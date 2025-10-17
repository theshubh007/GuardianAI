import { Router, Request, Response } from 'express';
import { patientStore } from '../patientStore.js';

const router = Router();

// GET /patient/:id
router.get('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const patient = patientStore.get(id);

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    res.json(patient);
  } catch (error) {
    console.error('[Patient] Error fetching patient:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
