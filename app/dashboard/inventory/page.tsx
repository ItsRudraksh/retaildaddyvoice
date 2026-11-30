'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { Mic, MicOff, Loader2, Package } from 'lucide-react';
import { getAllInventory, addInventoryItem, updateInventoryItem } from '@/lib/db';
import { createClient, LiveTranscriptionEvents } from "@deepgram/sdk";
import { getDeepgramApiKey, processVoiceCommand, type InventoryCommandResult, type InventoryItem as InventoryItemType } from "@/app/actions";
import type { InventoryItem } from '@/lib/mock-data';

export default function InventoryPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  
  const micButtonRef = useRef<HTMLButtonElement>(null);
  const mediaRecorderRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [connection, setConnection] = useState<any>(null);
  const connectionRef = useRef<any>(null);
  const transcriptRef = useRef('');
  const isProcessingRef = useRef(false);

  useEffect(() => {
    loadInventory();
  }, []);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    if (isRecording && micButtonRef.current) {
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
    } finally {
      setLoading(false);
    }
  }

  async function startRecording() {
    console.log('[VOICE] === START RECORDING ===');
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
             // Update ref directly to avoid state lag
             transcriptRef.current = (transcriptRef.current + " " + newText).trim();
             console.log('[VOICE] Final transcript updated. transcriptRef:', transcriptRef.current);
             // Update state for UI
             setTranscript(transcriptRef.current);
           }
        }
      });

      conn.on(LiveTranscriptionEvents.Error, (err) => {
         console.error('[VOICE] Deepgram ERROR:', err);
         setError('Listening error');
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
      
      // Store references for cleanup
      mediaRecorderRef.current = { 
        stop: () => {
          processor.disconnect();
          source.disconnect();
          audioContext.close();
        },
        stream 
      } as any;
      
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
      streamRef.current.getTracks().forEach((track: MediaStreamTrack) => {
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
      setError('No speech detected. Please try again.');
      setIsProcessing(false);
      isProcessingRef.current = false;
      return;
    }

    try {
      console.log('[VOICE] Sending to OpenRouter for parsing...');
      const result = await processVoiceCommand(text, 'inventory');
      console.log('[VOICE] OpenRouter response:', result);
      
      if (!result || result.type !== 'inventory' || !result.items?.length) {
        console.log('[VOICE] FAILED: Command not understood or no items');
        setError('Could not understand command. Try: "Add 500 Lux Soap at 20 rupees"');
        setIsProcessing(false);
        isProcessingRef.current = false;
        return;
      }

      console.log('[VOICE] Applying', result.items.length, 'inventory items...');
      await applyInventoryCommands(result.items);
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

  async function applyInventoryCommands(items: InventoryItemType[]) {
    const errors: string[] = [];
    
    for (const command of items) {
      const existingItem = inventory.find(
        (item) => item.name.toLowerCase() === command.productName.toLowerCase()
      );

      try {
        if (command.action === 'add' && !existingItem) {
          // Create new inventory item
          const newItem: InventoryItem = {
            id: 'inv' + Date.now() + Math.random().toString(36).substr(2, 5),
            name: command.productName,
            quantity: command.quantity || 0,
            unit: command.unit || 'pieces',
            price: command.price || 0,
          };
          await addInventoryItem(newItem);
        } else if (command.action === 'update' && existingItem) {
          const updatedItem = { ...existingItem };
          if (command.quantity !== null && command.quantity !== undefined) {
            updatedItem.quantity = command.quantity;
          }
          if (command.price !== null && command.price !== undefined) {
            updatedItem.price = command.price;
          }
          await updateInventoryItem(updatedItem);
        } else if (command.action === 'remove' && existingItem) {
          const updatedItem = { ...existingItem };
          updatedItem.quantity = Math.max(0, updatedItem.quantity - (command.quantity || 0));
          await updateInventoryItem(updatedItem);
        } else if (command.action === 'add' && existingItem) {
          // Add to existing item quantity
          const updatedItem = { ...existingItem };
          updatedItem.quantity += (command.quantity || 0);
          if (command.price) updatedItem.price = command.price;
          await updateInventoryItem(updatedItem);
        } else {
          errors.push(`"${command.productName}" not found`);
        }
      } catch (err) {
        errors.push(`Failed to update "${command.productName}"`);
        console.error(err);
      }
    }
    
    await loadInventory();
    
    if (errors.length > 0) {
      setError(`Some items failed: ${errors.join(', ')}`);
    } else {
      setError('');
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div
            className="w-12 h-12 border-4 border-t-transparent rounded-full animate-spin mx-auto mb-4"
            style={{ borderColor: 'var(--primary)', borderTopColor: 'transparent' }}
          />
          <p style={{ color: 'var(--text-secondary)' }}>Loading inventory...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
          Inventory Management
        </h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Manage stock via voice or manual input
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Voice Control */}
        <div className="lg:col-span-1">
          <div className="glass rounded-2xl p-6 sticky top-8" style={{ borderRadius: 'var(--radius)' }}>
            <h3 className="text-lg font-semibold mb-6 text-center" style={{ color: 'var(--text-primary)' }}>
              Voice Inventory
            </h3>

            <button
              ref={micButtonRef}
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isProcessing}
              className="w-20 h-20 rounded-full mx-auto mb-6 flex items-center justify-center transition-all duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: isRecording ? 'var(--danger)' : 'var(--primary)',
                color: 'var(--text-inverse)',
                boxShadow: isRecording ? '0 0 0 8px var(--primary-muted)' : 'var(--shadow-tight)',
              }}
            >
              {isProcessing ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : isRecording ? (
                <MicOff className="w-8 h-8" />
              ) : (
                <Mic className="w-8 h-8" />
              )}
            </button>

            <p className="text-sm text-center mb-4" style={{ color: 'var(--text-secondary)' }}>
              {isRecording ? 'Listening...' : isProcessing ? 'Processing command...' : 'Tap to speak'}
            </p>

            {transcript && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-4 rounded-xl"
                style={{
                  backgroundColor: 'var(--bg-glass)',
                  border: `1px solid var(--border-subtle)`,
                }}
              >
                <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Transcript:
                </p>
                <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
                  {transcript}
                </p>
              </motion.div>
            )}

            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-4 rounded-xl"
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

            <div className="pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                Example commands:
              </p>
              <div className="space-y-1">
                {[
                  'Add 500 Lux Soap at 20 rupees',
                  'Add 50 more sugar',
                  'Update rice price to 65 rupees',
                ].map((cmd) => (
                  <p key={cmd} className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    • "{cmd}"
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Inventory List */}
        <div className="lg:col-span-2">
          <div className="glass rounded-2xl overflow-hidden" style={{ borderRadius: 'var(--radius)' }}>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: `1px solid var(--border-subtle)` }}>
                    <th className="px-6 py-4 text-left text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Product
                    </th>
                    <th className="px-6 py-4 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Quantity
                    </th>
                    <th className="px-6 py-4 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Unit
                    </th>
                    <th className="px-6 py-4 text-right text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Price
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((item, index) => (
                    <motion.tr
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03 }}
                      className="hover:bg-glass-strong transition-colors"
                      style={{ borderBottom: `1px solid var(--border-subtle)` }}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: 'var(--primary-muted)' }}
                          >
                            <Package className="w-5 h-5" style={{ color: 'var(--primary)' }} />
                          </div>
                          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                            {item.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {item.quantity}
                      </td>
                      <td className="px-6 py-4 text-right" style={{ color: 'var(--text-secondary)' }}>
                        {item.unit}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {formatCurrency(item.price)}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
