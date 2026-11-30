'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { Mic, MicOff, Loader2, Save, X } from 'lucide-react';
import { getAllInventory, addBill } from '@/lib/db';
import { createClient, LiveTranscriptionEvents } from "@deepgram/sdk";
import { getDeepgramApiKey, processVoiceCommand, type BillingCommandResult, type BillingItem } from "@/app/actions";
import type { InventoryItem, BillItem } from '@/lib/mock-data';

type BillItemWithDetails = BillItem & {
  name: string;
  unit: string;
};

export default function NewBillPage() {
  const router = useRouter();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [billItems, setBillItems] = useState<BillItemWithDetails[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  
  const micButtonRef = useRef<HTMLButtonElement>(null);
  const mediaRecorderRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [connection, setConnection] = useState<any>(null);
  const connectionRef = useRef<any>(null); // For cleanup access
  const transcriptRef = useRef(''); // Ref to hold latest transcript for processing
  const isProcessingRef = useRef(false); // Prevent double processing

  useEffect(() => {
    loadInventory();
  }, []);

  useEffect(() => {
    transcriptRef.current = transcript; // Sync ref
  }, [transcript]);

  useEffect(() => {
    if (isRecording && micButtonRef.current) {
      // GSAP pulse animation
      gsap.to(micButtonRef.current, {
        scale: 1.1,
        duration: 0.6,
        yoyo: true,
        repeat: -1,
        ease: 'power2.inOut',
      });
    } else if (micButtonRef.current) {
      gsap.killTweensOf(micButtonRef.current);
      gsap.to(micButtonRef.current, { scale: 1, duration: 0.2 });
    }
  }, [isRecording]);

  async function loadInventory() {
    try {
      const items = await getAllInventory();
      setInventory(items);
    } catch (err) {
      console.error('Failed to load inventory:', err);
    }
  }

  async function startRecording() {
    console.log('[VOICE] === START RECORDING ===' );
    try {
      setError('');
      setTranscript('');
      transcriptRef.current = '';
      console.log('[VOICE] State reset. Fetching Deepgram API key...');

      const key = await getDeepgramApiKey();
      if (!key) {
        setError('Voice transcription is temporarily unavailable. Please try again.');
        return;
      }
      console.log('[VOICE] API key obtained. Creating Deepgram connection...');

      const deepgram = createClient(key);
      
      const conn = deepgram.listen.live({
        model: "nova-3",
        language: "multi",
        smart_format: true,
        interim_results: true,
        encoding: "linear16",
        sample_rate: 16000,
        endpointing: 100,
        
      });
      console.log('[VOICE] Deepgram connection config:', { model: 'nova-2', encoding: 'linear16', sample_rate: 16000 });

      conn.on(LiveTranscriptionEvents.Open, () => {
        console.log('[VOICE] Deepgram connection OPEN');
        setConnection(conn);
        setIsRecording(true);
      });

      conn.on(LiveTranscriptionEvents.Close, () => {
        console.log('[VOICE] Deepgram connection CLOSED');
        setIsRecording(false);
        setConnection(null);
      });

      conn.on(LiveTranscriptionEvents.Transcript, (data) => {
        const alt = data.channel.alternatives[0];
        const isFinal = data.is_final;
        console.log('[VOICE] Transcript event:', { isFinal, transcript: alt?.transcript || '(empty)', speech_final: data.speech_final });
        if (alt && alt.transcript) {
           if (isFinal) {
             const newText = alt.transcript;
             // Update ref immediately to avoid race condition with processCurrentTranscript
             transcriptRef.current = (transcriptRef.current + " " + newText).trim();
             console.log('[VOICE] Final transcript updated. transcriptRef:', transcriptRef.current);
             // Update state for UI
             setTranscript(transcriptRef.current);
           }
        }
      });

      conn.on(LiveTranscriptionEvents.Error, (err) => {
        console.error('[VOICE] Deepgram ERROR:', err);
        setError('Listening connection error');
      });

      console.log('[VOICE] Starting microphone capture...');
      // Start Microphone - use raw PCM format for reliable Deepgram transcription
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          channelCount: 1,
          sampleRate: 16000,
        } 
      });
      
      // Store stream ref for cleanup
      streamRef.current = stream;
      
      // Create AudioContext to convert to linear16 PCM
      const audioContext = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;
      
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      
      source.connect(processor);
      processor.connect(audioContext.destination);
      
      processor.onaudioprocess = (e) => {
        if (conn.getReadyState() === 1) {
          const inputData = e.inputBuffer.getChannelData(0);
          // Convert float32 to int16
          const pcmData = new Int16Array(inputData.length);
          for (let i = 0; i < inputData.length; i++) {
            const s = Math.max(-1, Math.min(1, inputData[i]));
            pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
          }
                    conn.send(pcmData.buffer);
        }
      };
      
      // Store processor reference for cleanup
      mediaRecorderRef.current = { 
        stop: () => {
          processor.disconnect();
          source.disconnect();
          audioContext.close();
        },
        };
      
      // Store connection ref for stopRecording access
      connectionRef.current = conn;
      
      console.log('[VOICE] Audio processing started (linear16 PCM at 16kHz)');
      console.log('[VOICE] Recording started successfully');

    } catch (err) {
      console.error('[VOICE] startRecording ERROR:', err);
      setError('Microphone access denied or connection failed');
    }
  }

  function stopRecording() {
    console.log('[VOICE] === STOP RECORDING ===');
    console.log('[VOICE] Current transcriptRef before stop:', transcriptRef.current);
    
    if (!isRecording) {
      console.log('[VOICE] stopRecording called but not recording');
      return;
    }
    
    // Set processing state immediately
    setIsRecording(false);
    setIsProcessing(true);
    
    // Tell Deepgram to flush final audio
    if (connectionRef.current) {
      console.log('[VOICE] Calling connection.finish() to flush final audio...');
      connectionRef.current.finish();
    }
    
    // Clean up audio resources immediately to release mic
    cleanupAudioResources();
    
    // Wait for final transcript then process
    console.log('[VOICE] Waiting 1200ms for final transcript to arrive...');
    setTimeout(() => {
      console.log('[VOICE] Timeout complete. transcriptRef now:', transcriptRef.current);
      processCurrentTranscript();
    }, 1200);
  }
  
  function cleanupAudioResources() {
    console.log('[VOICE] Cleaning up audio resources...');
    
    // Stop audio processor
    if (mediaRecorderRef.current?.stop) {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.log('[VOICE] Processor stop error (ignored):', e);
      }
    }
    
    // Close audio context
    if (audioContextRef.current?.state !== 'closed') {
      try {
        audioContextRef.current?.close();
      } catch (e) {
        console.log('[VOICE] AudioContext close error (ignored):', e);
      }
    }
    
    // Stop all media stream tracks - THIS releases the mic
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        console.log('[VOICE] Stopping track:', track.kind, track.label);
        track.stop();
      });
    }
    
    // Clear all refs
    mediaRecorderRef.current = null;
    audioContextRef.current = null;
    streamRef.current = null;
    connectionRef.current = null;
    setConnection(null);
    
    console.log('[VOICE] Audio resources cleaned up - mic should be released');
  }

  async function processCurrentTranscript() {
    // Prevent double processing
    if (isProcessingRef.current) {
      console.log('[VOICE] Already processing, skipping...');
      return;
    }
    isProcessingRef.current = true;
    
    console.log('[VOICE] === PROCESS TRANSCRIPT ===');
    const text = transcriptRef.current;
    console.log('[VOICE] Text to process:', JSON.stringify(text), 'length:', text?.length || 0);
    
    if (!text || text.length < 2) {
      console.log('[VOICE] FAILED: No speech detected (text empty or too short)');
      setError('No speech detected');
      setIsProcessing(false);
      isProcessingRef.current = false;
      return;
    }

    try {
      console.log('[VOICE] Sending to OpenRouter for parsing...');
      const result = await processVoiceCommand(text, 'billing', { products: inventory });
      console.log('[VOICE] OpenRouter response:', result);
      
      if (!result || result.type !== 'billing' || !result.items?.length) {
        console.log('[VOICE] FAILED: Command not understood or no items');
        setError('Could not understand command. Try: "Add 2 Lux Soap"');
        setIsProcessing(false);
        isProcessingRef.current = false;
        return;
      }

      console.log('[VOICE] Applying', result.items.length, 'billing items...');
      // Apply ALL items at once
      applyBillingCommands(result.items);
      console.log('[VOICE] === VOICE FLOW COMPLETE ===');
      setIsProcessing(false);
      isProcessingRef.current = false;
    } catch (err: any) {
      console.error('[VOICE] processCurrentTranscript ERROR:', err);
      setError(err.message || 'Failed to process audio');
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
  }

  function applyBillingCommands(items: BillingItem[]) {
    const newItems = [...billItems];
    const errors: string[] = [];
    
    for (const command of items) {
      const inventoryItem = inventory.find(
        (item) => item.name.toLowerCase() === command.productName.toLowerCase()
      );

      if (!inventoryItem) {
        errors.push(`"${command.productName}" not found`);
        continue;
      }

      const existingIndex = newItems.findIndex((item) => item.inventoryId === inventoryItem.id);

      if (command.action === 'add') {
        if (existingIndex >= 0) {
          newItems[existingIndex].quantity += command.quantity;
        } else {
          newItems.push({
            inventoryId: inventoryItem.id,
            quantity: command.quantity,
            price: inventoryItem.price,
            name: inventoryItem.name,
            unit: inventoryItem.unit,
          });
        }
      } else if (command.action === 'remove') {
        if (existingIndex >= 0) {
          newItems[existingIndex].quantity -= command.quantity;
          if (newItems[existingIndex].quantity <= 0) {
            newItems.splice(existingIndex, 1);
          }
        }
      } else if (command.action === 'update') {
        if (existingIndex >= 0) {
          newItems[existingIndex].quantity = command.quantity;
        }
      }
    }

    setBillItems(newItems);
    
    if (errors.length > 0) {
      setError(`Some items not found: ${errors.join(', ')}`);
    } else {
      setError('');
    }
  }

  function calculateTotal() {
    return billItems.reduce((sum, item) => sum + item.quantity * item.price, 0);
  }

  async function saveBill() {
    if (billItems.length === 0) {
      setError('Add at least one item to the bill');
      return;
    }

    try {
      const newBill = {
        id: 'b' + Date.now(),
        customerId: null,
        customerName,
        items: billItems.map((item) => ({
          inventoryId: item.inventoryId,
          quantity: item.quantity,
          price: item.price,
        })),
        total: calculateTotal(),
        createdAt: new Date().toISOString(),
      };

      await addBill(newBill);
      router.push(`/dashboard/billing/${newBill.id}`);
    } catch (err) {
      setError('Failed to save bill');
      console.error(err);
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
          New Bill
        </h1>
        <p style={{ color: 'var(--text-secondary)' }}>Use voice to add items quickly</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Voice Control */}
        <div className="space-y-6">
          {/* Customer Name */}
          <div className="glass rounded-2xl p-6" style={{ borderRadius: 'var(--radius)' }}>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
              Customer Name
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl outline-none transition-all"
              style={{
                backgroundColor: 'var(--bg-glass)',
                color: 'var(--text-primary)',
                border: `1px solid var(--border-subtle)`,
              }}
              placeholder="Enter customer name"
            />
          </div>

          {/* Voice Control */}
          <div className="glass rounded-2xl p-8 text-center" style={{ borderRadius: 'var(--radius)' }}>
            <h3 className="text-lg font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>
              Voice Billing
            </h3>

            {/* Mic Button */}
            <button
              ref={micButtonRef}
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isProcessing}
              className="w-24 h-24 rounded-full mx-auto mb-6 flex items-center justify-center transition-all duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: isRecording ? 'var(--danger)' : 'var(--primary)',
                color: 'var(--text-inverse)',
                boxShadow: isRecording ? '0 0 0 8px var(--primary-muted)' : 'var(--shadow-tight)',
              }}
            >
              {isProcessing ? (
                <Loader2 className="w-10 h-10 animate-spin" />
              ) : isRecording ? (
                <MicOff className="w-10 h-10" />
              ) : (
                <Mic className="w-10 h-10" />
              )}
            </button>

            {/* Status Text */}
            <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
              {isRecording ? 'Listening...' : isProcessing ? 'Processing command...' : 'Tap to speak'}
            </p>

            {/* Transcript */}
            {transcript && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 rounded-xl"
                style={{
                  backgroundColor: 'var(--bg-glass)',
                  border: `1px solid var(--border-subtle)`,
                }}
              >
                <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Transcript:
                </p>
                <p style={{ color: 'var(--text-primary)' }}>{transcript}</p>
              </motion.div>
            )}

            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 rounded-xl"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: `1px solid var(--danger)`,
                }}
              >
                <p className="text-sm" style={{ color: 'var(--danger)' }}>
                  {error}
                </p>
              </motion.div>
            )}

            {/* Example Commands */}
            <div className="mt-6 pt-6 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                Example commands:
              </p>
              <div className="space-y-1">
                {['Add 2 Lux Soap', 'Add 1 kg Sugar', 'Remove 1 soap'].map((cmd) => (
                  <p key={cmd} className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    • "{cmd}"
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Bill Preview */}
        <div className="space-y-6">
          <div className="glass rounded-2xl p-6" style={{ borderRadius: 'var(--radius)' }}>
            <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
              Bill Items
            </h3>

            {billItems.length === 0 ? (
              <div className="text-center py-12">
                <p style={{ color: 'var(--text-muted)' }}>No items yet. Use voice to add items.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {billItems.map((item, index) => (
                  <motion.div
                    key={item.inventoryId}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="flex items-center justify-between p-4 rounded-xl"
                    style={{
                      backgroundColor: 'var(--bg-glass)',
                      border: `1px solid var(--border-subtle)`,
                    }}
                  >
                    <div className="flex-1">
                      <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {item.name}
                      </p>
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {item.quantity} {item.unit} × {formatCurrency(item.price)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {formatCurrency(item.quantity * item.price)}
                      </p>
                      <button
                        onClick={() => setBillItems(billItems.filter((_, i) => i !== index))}
                        className="text-xs mt-1 hover:opacity-70"
                        style={{ color: 'var(--danger)' }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Total */}
            {billItems.length > 0 && (
              <div className="mt-6 pt-6 border-t flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-lg font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Total:
                </p>
                <p className="text-2xl font-bold" style={{ color: 'var(--primary)' }}>
                  {formatCurrency(calculateTotal())}
                </p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-4">
            <button
              onClick={() => router.back()}
              className="flex-1 px-6 py-3 rounded-xl font-semibold transition-all duration-200 hover:scale-105"
              style={{
                backgroundColor: 'transparent',
                border: `1px solid var(--border-subtle)`,
                color: 'var(--text-primary)',
              }}
            >
              Cancel
            </button>
            <button
              onClick={saveBill}
              disabled={billItems.length === 0}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--text-inverse)',
                boxShadow: 'var(--shadow-primary)',
              }}
            >
              <Save className="w-5 h-5" />
              Save Bill
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
