import Fastify from 'fastify';
import formbody from '@fastify/formbody';
import { config } from './config.js';
import { voiceRoutes } from './routes/voice.js';
import { audioRoutes } from './routes/audio.js';

const app = Fastify({ logger: true });

await app.register(formbody);

app.get('/health', async () => ({ status: 'ok', service: 'ebbot-voice-bridge' }));

await app.register(voiceRoutes, { prefix: '/voice' });
await app.register(audioRoutes, { prefix: '/audio' });

try {
  await app.listen({ port: config.PORT, host: '0.0.0.0' });
  console.log(`ebbot-voice-bridge listening on port ${config.PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
