import express from 'express';
import { sessionHeartbeat, getPromptToken } from '../controllers/controller.auth.js';
import { requireAuth } from '../middleware/middleware.auth.js';

const router = express.Router();

// POST /api/session/heartbeat (Invoked strictly by the active browser tab after 5m AWS API inactivity)
router.post('/heartbeat', requireAuth, sessionHeartbeat);

// GET /api/session/prompt-token (Refreshes 12h SHA-256 token for Smart Result Prompt API)
router.get('/prompt-token', requireAuth, getPromptToken);

export default router;
