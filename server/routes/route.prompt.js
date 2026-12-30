import express from 'express';
import { requireAuth } from '../middleware/middleware.auth.js';
import { fetchPromptsBatch } from '../services/service.prompt.js';

const router = express.Router();

// POST /api/prompts/batch (Authenticated server-to-server fallback proxy; always fail-silent)
router.post('/batch', requireAuth, async (req, res) => {
  const testNames = Array.isArray(req.body?.testNames) ? req.body.testNames : [];
  const promptMap = await fetchPromptsBatch(testNames);
  return res.json(promptMap);
});

export default router;
