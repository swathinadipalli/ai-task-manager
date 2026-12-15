import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as auth from '../controllers/auth.controller.js';
import * as tasks from '../controllers/task.controller.js';
import * as aiCtrl from '../controllers/ai.controller.js';
import { loginSchema, registerSchema } from '../validators/auth.validators.js';
import {
  createTaskSchema,
  idParamSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from '../validators/task.validators.js';
import { breakdownSchema, generateDescriptionSchema } from '../validators/ai.validators.js';

const isTest = process.env.NODE_ENV === 'test';

// Slow down brute-force login attempts.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => isTest,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Try again in a few minutes.' } },
});

// AI calls cost money; cap them per user.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  skip: () => isTest,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many AI requests. Please wait a minute.' } },
});

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

// --- Auth ---
router.post('/auth/register', authLimiter, validate(registerSchema), auth.register);
router.post('/auth/login', authLimiter, validate(loginSchema), auth.login);
router.get('/auth/me', requireAuth, auth.me);

// --- Tasks (all private) ---
router.get('/tasks/stats', requireAuth, tasks.getStats);
router.get('/tasks', requireAuth, validate(listTasksQuerySchema, 'query'), tasks.listTasks);
router.post('/tasks', requireAuth, validate(createTaskSchema), tasks.createTask);
router.get('/tasks/:id', requireAuth, validate(idParamSchema, 'params'), tasks.getTask);
router.patch(
  '/tasks/:id',
  requireAuth,
  validate(idParamSchema, 'params'),
  validate(updateTaskSchema),
  tasks.updateTask
);
router.delete('/tasks/:id', requireAuth, validate(idParamSchema, 'params'), tasks.deleteTask);

// --- AI (all private) ---
router.get('/ai/status', requireAuth, aiCtrl.status);
router.post('/ai/describe', requireAuth, aiLimiter, validate(generateDescriptionSchema), aiCtrl.generateDescription);
router.post('/ai/breakdown', requireAuth, aiLimiter, validate(breakdownSchema), aiCtrl.breakdownTask);
router.post('/ai/suggestions', requireAuth, aiLimiter, aiCtrl.suggestFocus);

export default router;
