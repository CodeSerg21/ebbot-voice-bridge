/**
 * Simulates a full voice call flow without Twilio.
 * Usage: npx tsx scripts/test-flow.ts
 */
import { classifyIntent } from '../src/services/conversation.js';
import { checkOrderStatus, checkBilling, createTicket } from '../src/services/middleware-client.js';
import { getOrCreateState, getTranscript, cleanupState } from '../src/state/call-state.js';

const CALL_SID = 'TEST-' + Date.now();
const CALLER_PHONE = '+46701234567';

async function simulateCall() {
  console.log('=== Ebbot Voice Bridge - Flow Test ===\n');

  getOrCreateState(CALL_SID, CALLER_PHONE);

  const turns = [
    'Hej, jag vill kolla min beställning',
    'Mitt ordernummer är ORD-003',
    'Tack, det var allt. Hej då!',
  ];

  for (const text of turns) {
    console.log(`Caller: ${text}`);
    const result = await classifyIntent(CALL_SID, text);
    console.log(`Intent: ${result.intent}`);
    console.log(`Entities:`, result.entities);

    if (result.direct_response) {
      console.log(`Agent: ${result.direct_response}`);
    } else if (result.needs_clarification) {
      console.log(`Agent (clarifying): ${result.clarification_question}`);
    } else if (result.intent === 'order_status' && result.entities.order_id) {
      const res = await checkOrderStatus(result.entities.order_id);
      console.log(`Middleware: ${res.status} — ${res.user_message}`);
    } else if (result.intent === 'billing' && result.entities.customer_id) {
      const res = await checkBilling(result.entities.customer_id);
      console.log(`Middleware: ${res.status} — ${res.user_message}`);
    } else if (result.intent === 'create_ticket') {
      const res = await createTicket(
        result.entities.issue_summary || 'test issue',
        result.entities.priority || 'medium',
      );
      console.log(`Middleware: ${res.status} — ${res.user_message}`);
    }
    console.log('---');
  }

  console.log('\n=== Transcript ===');
  console.log(getTranscript(CALL_SID));

  cleanupState(CALL_SID);
  console.log('\nDone.');
}

simulateCall().catch(console.error);
