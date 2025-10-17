import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { patientStore } from './patientStore.js';
import { knowledgeStore } from './knowledgeStore.js';
import { learningLoop } from './learningLoop.js';
import eventsRouter from './routes/events.js';
import patientRouter from './routes/patient.js';
import kbRouter from './routes/kb.js';
import apifyRouter from './routes/apify.js';
import streamRouter from './routes/stream.js';
import feedbackRouter from './routes/feedback.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.WEB_APP_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// Routes
app.use('/events', eventsRouter);
app.use('/patient', patientRouter);
app.use('/kb', kbRouter);
app.use('/feedback', feedbackRouter);
app.use('/', apifyRouter);
app.use('/stream', streamRouter);

// Initialize stores and start server
async function start() {
  try {
    console.log('[Server] Loading data stores...');
    await patientStore.load();
    await knowledgeStore.load();
    await learningLoop.load();
    console.log('[Server] Data stores loaded successfully');

    app.listen(PORT, () => {
      console.log(`Guardian-Lite Controller API running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('[Server] Failed to start:', error);
    process.exit(1);
  }
}

start();
