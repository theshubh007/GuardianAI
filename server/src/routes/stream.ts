import { Router, Request, Response } from 'express';
import { streamManager } from '../streamManager.js';
import { randomUUID } from 'crypto';

const router = Router();

// GET /stream
router.get('/', (req: Request, res: Response) => {
  const clientId = randomUUID();

  streamManager.addClient(clientId, res);

  // Keep connection alive with heartbeat
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch (error) {
      clearInterval(heartbeat);
    }
  }, 30000); // Every 30 seconds

  // Clean up on close
  res.on('close', () => {
    clearInterval(heartbeat);
  });
});

export default router;
