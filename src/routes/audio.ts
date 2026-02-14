import { FastifyInstance } from 'fastify';
import { getAudio } from '../services/tts.js';

export async function audioRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const buffer = getAudio(req.params.id);

    if (!buffer) {
      reply.code(404).send({ error: 'Audio not found or expired' });
      return;
    }

    reply
      .type('audio/mpeg')
      .header('Cache-Control', 'no-store')
      .send(buffer);
  });
}
