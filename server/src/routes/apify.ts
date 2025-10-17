import { Router, Request, Response } from 'express';
import { knowledgeStore } from '../knowledgeStore.js';
import { eventBus } from '../eventBus.js';
import { workflowOrchestrator } from '../workflowOrchestrator.js';
import { validateApifyHook } from '../validation.js';

const router = Router();

// POST /apify-hook
router.post('/apify-hook', async (req: Request, res: Response) => {
  try {
    // Validate payload
    const validation = validateApifyHook(req.body);
    if (!validation.isValid()) {
      return res.status(400).json({
        error: 'Invalid request payload',
        details: validation.getErrors()
      });
    }

    const { url, title, text, ts } = req.body;

    // Generate ID from URL
    const id = 'policy-' + url.split('/').pop()?.replace(/[^a-z0-9]/gi, '-').toLowerCase();

    // Upsert into knowledge store
    await knowledgeStore.upsert({
      id,
      title,
      source_url: url,
      text,
      last_crawled: ts || new Date().toISOString()
    });

    // Emit event
    eventBus.publish({
      type: 'kb_updated',
      message: `Policy updated: ${title}`,
      data: { id, title, url },
      ts: new Date().toISOString()
    });

    // Trigger orchestrator to re-verify active handoffs against new policy
    handlePolicyUpdateAsync(id);

    res.json({
      message: 'Policy document updated',
      id
    });
  } catch (error) {
    console.error('[Apify] Error processing webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to handle policy update asynchronously
async function handlePolicyUpdateAsync(policyId: string) {
  try {
    await workflowOrchestrator.handlePolicyUpdate(policyId);
  } catch (error) {
    console.error('[Apify] Error in orchestrator policy update:', error);
  }
}

export default router;
