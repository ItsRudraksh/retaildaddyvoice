'use server';

import { createClient } from '@deepgram/sdk';
import { OpenRouter } from '@openrouter/sdk';
import dotenv from 'dotenv';

dotenv.config();

// Types for multi-item support
export type VoiceCommandType = "billing" | "inventory";

export type BillingItem = {
  action: "add" | "remove" | "update";
  productName: string;
  quantity: number;
  unit?: string;
};

export type InventoryItem = {
  action: "add" | "update" | "remove";
  productName: string;
  quantity?: number;
  unit?: string;
  price?: number;
};

export type BillingCommandResult = {
  type: "billing";
  items: BillingItem[];
};

export type InventoryCommandResult = {
  type: "inventory";
  items: InventoryItem[];
};

// Legacy single-item types for backwards compatibility
export type BillingCommand = {
  type: "billing";
  action: "add" | "remove" | "update";
  productName: string;
  quantity: number;
  unit?: string;
};

export type InventoryCommand = {
  type: "inventory";
  action: "add" | "update" | "remove";
  productName: string;
  quantity?: number;
  unit?: string;
  price?: number;
};

/**
 * Get a temporary Deepgram API key for the client
 * This is safer than exposing the long-lived key
 */
export async function getDeepgramApiKey() {
  const deepgram = createClient(process.env.DEEPGRAM_API_KEY);
  
  try {
    const projectsResult = await deepgram.manage.getProjects();
    if (!projectsResult.result?.projects?.[0]) {
      throw new Error("No Deepgram projects found");
    }
    const projectId = projectsResult.result.projects[0].project_id;
    
    const { result, error } = await deepgram.manage.createProjectKey(projectId, {
      comment: 'Ephemeral Client Key',
      scopes: ['usage:write'],
      time_to_live_in_seconds: 60,
    });

    if (error) throw error;
    return result.key;
  } catch (err) {
    console.error('Failed to create temporary Deepgram key:', err);
    return process.env.DEEPGRAM_API_KEY; 
  }
}

/**
 * Process a Transcribed Text Command using OpenRouter
 * Now supports MULTIPLE items in a single utterance
 */
export async function processVoiceCommand(
  transcript: string, 
  contextType: 'billing' | 'inventory',
  contextData?: any
): Promise<BillingCommandResult | InventoryCommandResult | null> {
  
  const openrouter = new OpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY,
  });

  let prompt = '';
  let schema: any = {};

  if (contextType === 'billing') {
    const products = contextData?.products || [];
    const productList = products.map((p: any) => `${p.name} (${p.unit})`).join(", ");
    
    prompt = `You are a voice command parser for retail billing. Parse the voice command and extract ALL items mentioned. Users often mention multiple items in one sentence like "add 1 kg sugar, 2 kg wheat, and 3 kg rice".

Available products: ${productList}

IMPORTANT: Extract EVERY product mentioned. Match product names to the available products list (case-insensitive, partial match OK).

Voice command: "${transcript}"`;

    schema = {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              action: { type: "string", enum: ["add", "remove", "update"] },
              productName: { type: "string" },
              quantity: { type: "number" },
              unit: { type: "string", nullable: true }
            },
            required: ["action", "productName", "quantity"],
            additionalProperties: false
          }
        }
      },
      required: ["items"],
      additionalProperties: false
    };

  } else {
    prompt = `You are a voice command parser for retail inventory management. Parse the voice command and extract ALL items mentioned. Users often mention multiple items like "add 500 Lux Soap at 20 rupees, 100 Dove Soap at 35 rupees".

IMPORTANT: Extract EVERY product mentioned with its quantity, unit, and price if specified.

Voice command: "${transcript}"`;

    schema = {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              action: { type: "string", enum: ["add", "update", "remove"] },
              productName: { type: "string" },
              quantity: { type: "number", nullable: true },
              unit: { type: "string", nullable: true },
              price: { type: "number", nullable: true }
            },
            required: ["action", "productName"],
            additionalProperties: false
          }
        }
      },
      required: ["items"],
      additionalProperties: false
    };
  }

  try {
    // @ts-ignore
    const completion = await openrouter.chat.send({
      model: "mistralai/devstral-2512:free",
      messages: [
        { role: "system", content: "You are a helpful assistant that outputs strict JSON. Always extract ALL items mentioned in the voice command into the items array." },
        { role: "user", content: prompt }
      ],
      responseFormat: {
        type: "json_schema",
        jsonSchema: {
          name: "command",
          strict: true,
          schema: schema
        }
      }
    });

    const content = completion.choices[0].message.content;
    if (!content || typeof content !== 'string') return null;

    const parsed = JSON.parse(content);
    
    // Ensure items array exists
    if (!parsed.items || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return null;
    }
    
    console.log('[AI] Parsed multi-item command:', parsed);
    
    return {
      type: contextType,
      items: parsed.items
    } as BillingCommandResult | InventoryCommandResult;

  } catch (error) {
    console.warn('OpenRouter SDK call failed:', error);
    return null;
  }
}
