import { config } from '../config.js';
import { v4 as uuidv4 } from 'uuid';

const audioStore = new Map<string, { buffer: Buffer; timer: ReturnType<typeof setTimeout> }>();

export function storeAudio(buffer: Buffer, ttlMs: number = 60_000): string {
  const id = uuidv4();
  const timer = setTimeout(() => audioStore.delete(id), ttlMs);
  audioStore.set(id, { buffer, timer });
  return id;
}

export function getAudio(id: string): Buffer | null {
  const entry = audioStore.get(id);
  return entry?.buffer ?? null;
}

export function getAudioUrl(id: string): string {
  return `${config.PUBLIC_URL}/audio/${id}`;
}

export async function textToSpeech(text: string, language: 'sv' | 'en' = 'sv'): Promise<Buffer | null> {
  const voiceId = language === 'sv' ? config.ELEVENLABS_VOICE_ID_SV : config.ELEVENLABS_VOICE_ID_EN;

  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': config.ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_turbo_v2_5',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.0,
          use_speaker_boost: true,
        },
      }),
    });

    if (!response.ok) {
      console.error(`ElevenLabs TTS failed: ${response.status} ${response.statusText}`);
      return null;
    }

    return Buffer.from(await response.arrayBuffer());
  } catch (err) {
    console.error('ElevenLabs TTS error:', err);
    return null;
  }
}

export async function generateAndStoreAudio(text: string, language: 'sv' | 'en'): Promise<string | null> {
  const buffer = await textToSpeech(text, language);
  if (!buffer) return null;
  const id = storeAudio(buffer);
  return getAudioUrl(id);
}
