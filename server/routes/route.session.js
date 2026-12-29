import express from 'express';
import { sessionHeartbeat } from '../controllers/controller.auth.js';
import { requireAuth } from '../middleware/middleware.auth.js';

const router = express.Router();

// POST /api/session/heartbeat (Invoked strictly by the active browser tab after 5m AWS API inactivity)
router.post('/heartbeat', requireAuth, sessionHeartbeat);

export default router;
