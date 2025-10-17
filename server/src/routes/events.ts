import { Router, Request, Response } from 'express';
import { eventBus } from '../eventBus.js';
import { workflowOrchestrator } from '../workflowOrchestrator.js';
import { patientStore } from '../patientStore.js';
import { validateHandoffStart, validateLabResult } from '../validation.js';

const router = Router();

// POST /events/handoff.start
router.post('/handoff.start', async (req: Request, res: Response) => {
  try {
    // Validate payload
    const validation = validateHandoffStart(req.body);
    if (!validation.isValid()) {
      return res.status(400).json({
        error: 'Invalid request payload',
        details: validation.getErrors()
      });
    }

    const { patientId, by, ts } = req.body;

    // Emit event
    eventBus.publish({
      type: 'handoff_started',
      patientId,
      message: `Handoff started for ${patientId} by ${by || 'unknown'}`,
      data: { by, ts: ts || new Date().toISOString() },
      ts: new Date().toISOString()
    });

    // Use orchestrator to handle workflow
    handleEventAsync(patientId, {
      type: 'handoff.start',
      patientId,
      by,
      ts: ts || new Date().toISOString()
    });

    res.status(202).json({
      message: 'Handoff started',
      patientId
    });
  } catch (error) {
    console.error('[Events] Error in handoff.start:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /events/lab.result
router.post('/lab.result', async (req: Request, res: Response) => {
  try {
    // Validate payload
    const validation = validateLabResult(req.body);
    if (!validation.isValid()) {
      return res.status(400).json({
        error: 'Invalid request payload',
        details: validation.getErrors()
      });
    }

    const { patientId, name, value, unit, flag, ts } = req.body;

    const labResult = {
      name,
      value,
      unit: unit || '',
      flag: flag || 'normal',
      timestamp: ts || new Date().toISOString()
    };

    // Update patient record
    patientStore.overlay(patientId, {
      labs: [labResult]
    });

    // Emit event
    eventBus.publish({
      type: 'lab_arrived',
      patientId,
      message: `Lab result arrived for ${patientId}: ${name} = ${value} ${unit || ''} (${flag || 'normal'})`,
      data: labResult,
      ts: new Date().toISOString()
    });

    // Use orchestrator to handle workflow (determines if urgent or routine)
    handleEventAsync(patientId, {
      type: 'lab.result',
      patientId,
      lab: labResult,
      ts: ts || new Date().toISOString()
    });

    res.status(202).json({
      message: 'Lab result received',
      patientId
    });
  } catch (error) {
    console.error('[Events] Error in lab.result:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to handle events asynchronously via orchestrator
async function handleEventAsync(patientId: string, event: any) {
  try {
    await workflowOrchestrator.handleEvent(event);
  } catch (error) {
    console.error(`[Events] Error in orchestrator for ${patientId}:`, error);
  }
}

export default router;
