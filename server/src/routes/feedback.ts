import { Router, Request, Response } from 'express';
import { learningLoop } from '../learningLoop.js';
import { eventBus } from '../eventBus.js';
import { workflowOrchestrator } from '../workflowOrchestrator.js';
import { validateFeedback } from '../validation.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// POST /feedback
router.post('/', async (req: Request, res: Response) => {
  try {
    // Validate payload
    const validation = validateFeedback(req.body);
    if (!validation.isValid()) {
      return res.status(400).json({
        error: 'Invalid request payload',
        details: validation.getErrors()
      });
    }

    const { patientId, alertId, useful, ack_ms, triggeredFeatures } = req.body;

    // Append to alerts log
    const logPath = path.join(__dirname, '..', '..', '..', 'data', 'logs', 'alerts_log.json');
    const logData = await fs.readFile(logPath, 'utf-8');
    const logs = JSON.parse(logData);

    logs.push({
      patientId,
      alertId,
      useful,
      ack_ms,
      triggeredFeatures,
      ts: new Date().toISOString()
    });

    await fs.writeFile(logPath, JSON.stringify(logs, null, 2), 'utf-8');

    // Update learning weights
    const updatedWeights = await learningLoop.update({
      patientId,
      alertId,
      useful,
      ack_ms,
      triggeredFeatures
    });

    // Emit event
    eventBus.publish({
      type: 'weights_updated',
      patientId,
      message: `Weights updated after feedback (useful=${useful}, ack_ms=${ack_ms}ms)`,
      data: { weights: updatedWeights },
      ts: new Date().toISOString()
    });

    // Trigger orchestrator to handle weight updates (may re-analyze active handoffs)
    handleWeightsUpdateAsync();

    res.json({
      message: 'Feedback received',
      weights: updatedWeights
    });
  } catch (error) {
    console.error('[Feedback] Error processing feedback:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to handle weights update asynchronously
async function handleWeightsUpdateAsync() {
  try {
    await workflowOrchestrator.handleWeightsUpdate();
  } catch (error) {
    console.error('[Feedback] Error in orchestrator weight update:', error);
  }
}

export default router;
