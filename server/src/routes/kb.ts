import { Router, Request, Response } from 'express';
import { knowledgeStore } from '../knowledgeStore.js';
import { validateKbSearch } from '../validation.js';

const router = Router();

// POST /kb/search
router.post('/search', (req: Request, res: Response) => {
  try {
    // Validate payload
    const validation = validateKbSearch(req.body);
    if (!validation.isValid()) {
      return res.status(400).json({
        error: 'Invalid request payload',
        details: validation.getErrors()
      });
    }

    const { query } = req.body;

    const snippets = knowledgeStore.search(query);

    res.json({ snippets });
  } catch (error) {
    console.error('[KB] Error searching knowledge base:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
