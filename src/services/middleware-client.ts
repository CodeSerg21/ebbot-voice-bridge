import { config } from '../config.js';

export interface ToolResponse {
  status: 'found' | 'not_found' | 'busy' | 'error';
  user_message: string;
  data?: Record<string, unknown>;
  retry_after_ms?: number;
  escalate?: boolean;
}

const TIMEOUT_MS = 5_000;

async function middlewareRequest(path: string, options: RequestInit = {}): Promise<ToolResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${config.MIDDLEWARE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Authorization': `Bearer ${config.MIDDLEWARE_API_KEY}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      console.error(`Middleware ${path} returned ${response.status}`);
      return {
        status: 'error',
        user_message: "I'm having trouble accessing that right now. Would you like me to connect you with someone?",
        escalate: true,
      };
    }

    return await response.json() as ToolResponse;
  } catch (err) {
    console.error(`Middleware ${path} error:`, err);
    return {
      status: 'error',
      user_message: "I'm having trouble reaching our systems. Let me connect you with a team member.",
      escalate: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkOrderStatus(orderId: string): Promise<ToolResponse> {
  return middlewareRequest(`/api/tools/order-status?order_id=${encodeURIComponent(orderId)}`);
}

export async function checkBilling(customerId: string): Promise<ToolResponse> {
  return middlewareRequest(`/api/tools/billing?customer_id=${encodeURIComponent(customerId)}`);
}

export async function createTicket(issueSummary: string, priority: string): Promise<ToolResponse> {
  return middlewareRequest('/api/tools/create-ticket', {
    method: 'POST',
    body: JSON.stringify({ issue_summary: issueSummary, priority }),
  });
}

export interface PostCallPayload {
  call_id: string;
  transcript: string;
  duration: number;
  from_number: string;
  actions_executed: Array<{ action: string; status: string; result: string }>;
}

export async function postCallWebhook(payload: PostCallPayload): Promise<void> {
  try {
    await fetch(`${config.MIDDLEWARE_URL}/api/webhook/post-call`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.MIDDLEWARE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.error('Post-call webhook error:', err);
  }
}
