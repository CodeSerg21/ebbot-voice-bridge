import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { getOrCreateState, addTurn, detectLanguage } from '../state/call-state.js';

const anthropic = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });

export interface IntentResult {
  intent: 'order_status' | 'billing' | 'create_ticket' | 'transfer' | 'greeting' | 'goodbye' | 'unclear';
  entities: {
    order_id: string | null;
    customer_id: string | null;
    issue_summary: string | null;
    priority: 'low' | 'medium' | 'high' | null;
  };
  needs_clarification: boolean;
  clarification_question: string | null;
  direct_response: string | null;
}

const INTENT_PROMPT = `You are routing calls for Ebbot customer service (Swedish AI platform).
Based on the caller's message and conversation history, respond with ONLY a JSON object (no markdown, no code fences):
{
  "intent": "order_status" | "billing" | "create_ticket" | "transfer" | "greeting" | "goodbye" | "unclear",
  "entities": {
    "order_id": "string or null",
    "customer_id": "string or null",
    "issue_summary": "string or null",
    "priority": "low" | "medium" | "high" | null
  },
  "needs_clarification": true | false,
  "clarification_question": "string or null",
  "direct_response": "string or null"
}
Rules:
- If intent is clear and entities present: set intent + entities
- If intent is clear but entities missing: set needs_clarification=true with a question
- If greeting/goodbye: set direct_response with a natural reply
- If caller wants a human: set intent="transfer"
- For order IDs use format ORD-001 to ORD-010
- For customer IDs use format CUST-001 to CUST-010
- If no specific ID mentioned, default order_id to null (ask for it)
- Never invent data. Only extract what the caller actually said.
- Keep clarification_question under 15 words.
- Respond in the same language as the caller (Swedish or English).`;

export async function classifyIntent(callSid: string, callerText: string): Promise<IntentResult> {
  const state = getOrCreateState(callSid, '');

  // Detect and update language
  state.language = detectLanguage(callerText);

  // Add caller turn
  addTurn(callSid, 'caller', callerText);

  // Build conversation history
  const history = state.turns
    .slice(0, -1) // exclude the turn we just added
    .map(t => `${t.role === 'caller' ? 'Caller' : 'Agent'}: ${t.text}`)
    .join('\n') || '(no previous turns)';

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250514',
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: `${INTENT_PROMPT}\n\nConversation so far:\n${history}\n\nCaller just said: "${callerText}"`,
      }],
    });

    const raw = message.content[0].type === 'text' ? message.content[0].text : '{}';
    const clean = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(clean) as IntentResult;

    // Track intent
    if (parsed.intent) {
      state.intents.push(parsed.intent);
    }

    return parsed;
  } catch (err) {
    console.error('Claude intent classification error:', err);
    return {
      intent: 'unclear',
      entities: { order_id: null, customer_id: null, issue_summary: null, priority: null },
      needs_clarification: false,
      clarification_question: null,
      direct_response: state.language === 'sv'
        ? 'Jag förstod inte riktigt. Kan du upprepa det?'
        : "I'm sorry, could you repeat that?",
    };
  }
}
