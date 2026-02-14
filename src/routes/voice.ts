import { FastifyInstance } from 'fastify';
import { classifyIntent } from '../services/conversation.js';
import { checkOrderStatus, checkBilling, createTicket, postCallWebhook } from '../services/middleware-client.js';
import { generateAndStoreAudio } from '../services/tts.js';
import {
  buildPlayGatherResponse,
  buildSayGatherResponse,
  buildTransferResponse,
  buildGoodbyeResponse,
} from '../services/twiml-builder.js';
import { getOrCreateState, addTurn, addAction, getTranscript, cleanupState } from '../state/call-state.js';
import { config } from '../config.js';

interface TwilioBody {
  CallSid: string;
  From: string;
  SpeechResult?: string;
  CallStatus?: string;
  CallDuration?: string;
}

function langCode(lang: 'sv' | 'en'): string {
  return lang === 'sv' ? 'sv-SE' : 'en-US';
}

export async function voiceRoutes(app: FastifyInstance) {
  // Initial incoming call — greet and gather first speech
  app.post<{ Body: TwilioBody }>('/incoming', async (req, reply) => {
    const { CallSid, From } = req.body;
    const state = getOrCreateState(CallSid, From);

    const greeting = state.language === 'sv'
      ? 'Hej! Välkommen till Ebbot kundservice. Hur kan jag hjälpa dig?'
      : 'Hello! Welcome to Ebbot customer service. How can I help you?';

    addTurn(CallSid, 'agent', greeting);

    const audioUrl = await generateAndStoreAudio(greeting, state.language);
    const gatherAction = `${config.PUBLIC_URL}/voice/gather`;

    const twiml = audioUrl
      ? buildPlayGatherResponse(audioUrl, gatherAction, langCode(state.language))
      : buildSayGatherResponse(greeting, gatherAction, langCode(state.language));

    reply.type('text/xml').send(twiml);
  });

  // Handle speech input from caller
  app.post<{ Body: TwilioBody }>('/gather', async (req, reply) => {
    const { CallSid, SpeechResult } = req.body;

    if (!SpeechResult) {
      const fallback = buildSayGatherResponse(
        'Jag hörde inte det. Kan du upprepa?',
        `${config.PUBLIC_URL}/voice/gather`,
        'sv-SE',
      );
      reply.type('text/xml').send(fallback);
      return;
    }

    const intent = await classifyIntent(CallSid, SpeechResult);
    const state = getOrCreateState(CallSid, '');
    const lc = langCode(state.language);
    const gatherAction = `${config.PUBLIC_URL}/voice/gather`;

    let responseText: string;

    // Handle direct responses (greeting, goodbye, unclear)
    if (intent.direct_response) {
      if (intent.intent === 'goodbye') {
        addTurn(CallSid, 'agent', intent.direct_response);
        const audioUrl = await generateAndStoreAudio(intent.direct_response, state.language);
        const twiml = buildGoodbyeResponse(
          audioUrl ? '' : intent.direct_response,
          lc,
        );
        // If we have audio, play it before hangup; otherwise Say handles it
        if (audioUrl) {
          reply.type('text/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<Response><Play>${audioUrl}</Play><Hangup/></Response>`);
        } else {
          reply.type('text/xml').send(twiml);
        }
        return;
      }
      responseText = intent.direct_response;
    } else if (intent.needs_clarification && intent.clarification_question) {
      responseText = intent.clarification_question;
    } else if (intent.intent === 'transfer') {
      const msg = state.language === 'sv'
        ? 'Jag kopplar dig till en medarbetare. Vänta ett ögonblick.'
        : "I'll transfer you to a team member. One moment please.";
      addTurn(CallSid, 'agent', msg);
      const twiml = buildTransferResponse(msg, config.TRANSFER_NUMBER, lc);
      reply.type('text/xml').send(twiml);
      return;
    } else {
      // Execute middleware action based on intent
      const result = await executeAction(CallSid, intent.intent, intent.entities);
      responseText = result;
    }

    addTurn(CallSid, 'agent', responseText);

    const audioUrl = await generateAndStoreAudio(responseText, state.language);
    const twiml = audioUrl
      ? buildPlayGatherResponse(audioUrl, gatherAction, lc)
      : buildSayGatherResponse(responseText, gatherAction, lc);

    reply.type('text/xml').send(twiml);
  });

  // Call status webhook — fire post-call webhook on completion
  app.post<{ Body: TwilioBody }>('/status', async (req) => {
    const { CallSid, CallStatus, CallDuration, From } = req.body;

    if (CallStatus === 'completed') {
      const transcript = getTranscript(CallSid);
      const state = cleanupState(CallSid);

      if (state) {
        await postCallWebhook({
          call_id: CallSid,
          transcript,
          duration: parseInt(CallDuration || '0', 10),
          from_number: From || state.callerPhone,
          actions_executed: state.actionsExecuted,
        });
      }
    }
  });
}

async function executeAction(
  callSid: string,
  intent: string,
  entities: { order_id: string | null; customer_id: string | null; issue_summary: string | null; priority: 'low' | 'medium' | 'high' | null },
): Promise<string> {
  switch (intent) {
    case 'order_status': {
      if (!entities.order_id) return 'Vilket ordernummer gäller det?';
      const res = await checkOrderStatus(entities.order_id);
      addAction(callSid, 'order_status', res.status, res.user_message);
      return res.user_message;
    }
    case 'billing': {
      if (!entities.customer_id) return 'Kan du ge mig ditt kundnummer?';
      const res = await checkBilling(entities.customer_id);
      addAction(callSid, 'billing', res.status, res.user_message);
      return res.user_message;
    }
    case 'create_ticket': {
      const summary = entities.issue_summary || 'Customer issue (no details provided)';
      const priority = entities.priority || 'medium';
      const res = await createTicket(summary, priority);
      addAction(callSid, 'create_ticket', res.status, res.user_message);
      return res.user_message;
    }
    default:
      return 'Jag är inte helt säker på vad du menar. Kan du förklara lite mer?';
  }
}
