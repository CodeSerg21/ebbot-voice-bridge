export interface ConversationTurn {
  role: 'caller' | 'agent';
  text: string;
  timestamp: Date;
}

export interface ActionRecord {
  action: string;
  status: string;
  result: string;
}

export interface ConversationState {
  callSid: string;
  callerPhone: string;
  turns: ConversationTurn[];
  intents: string[];
  actionsExecuted: ActionRecord[];
  language: 'sv' | 'en';
  startedAt: Date;
}

const callStates = new Map<string, ConversationState>();

export function getOrCreateState(callSid: string, callerPhone: string): ConversationState {
  let state = callStates.get(callSid);
  if (!state) {
    state = {
      callSid,
      callerPhone,
      turns: [],
      intents: [],
      actionsExecuted: [],
      language: 'sv',
      startedAt: new Date(),
    };
    callStates.set(callSid, state);
  }
  return state;
}

export function getState(callSid: string): ConversationState | undefined {
  return callStates.get(callSid);
}

export function addTurn(callSid: string, role: 'caller' | 'agent', text: string): void {
  const state = callStates.get(callSid);
  if (state) {
    state.turns.push({ role, text, timestamp: new Date() });
  }
}

export function addAction(callSid: string, action: string, status: string, result: string): void {
  const state = callStates.get(callSid);
  if (state) {
    state.actionsExecuted.push({ action, status, result });
  }
}

export function getTranscript(callSid: string): string {
  const state = callStates.get(callSid);
  if (!state) return '';
  return state.turns
    .map(t => `${t.role === 'caller' ? 'Caller' : 'Agent'}: ${t.text}`)
    .join('\n');
}

export function cleanupState(callSid: string): ConversationState | undefined {
  const state = callStates.get(callSid);
  callStates.delete(callSid);
  return state;
}

export function detectLanguage(text: string): 'sv' | 'en' {
  const swedishPattern = /[åäöÅÄÖ]|beställning|faktura|hjälp|kundservice|hej|tack|var är/i;
  return swedishPattern.test(text) ? 'sv' : 'en';
}
