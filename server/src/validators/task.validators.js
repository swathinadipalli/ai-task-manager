import { z } from 'zod';
import { CATEGORIES, PRIORITIES, STATUSES } from '../models/Task.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const subtask = z.object({
  title: z.string().trim().min(1).max(200),
  done: z.boolean().optional().default(false),
});

// Accepts an ISO date/datetime string or null (to clear the deadline).
const dueDate = z
  .union([z.iso.datetime({ offset: true }), z.iso.date(), z.null()])
  .transform((v) => (v ? new Date(v) : null));

const taskFields = {
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().trim().max(5000),
  priority: z.enum(PRIORITIES),
  status: z.enum(STATUSES),
  category: z.enum(CATEGORIES),
  dueDate,
  subtasks: z.array(subtask).max(50),
  aiGenerated: z.boolean(),
};

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskFields.description.optional().default(''),
  priority: taskFields.priority.optional(),
  status: taskFields.status.optional(),
  category: taskFields.category.optional(),
  dueDate: dueDate.optional(),
  subtasks: taskFields.subtasks.optional(),
  aiGenerated: taskFields.aiGenerated.optional(),
});

// PATCH: every field optional, but at least one must be present.
export const updateTaskSchema = z
  .object(taskFields)
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'Provide at least one field to update' });

export const idParamSchema = z.object({ id: objectId });

const SORT_FIELDS = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'title', 'status'];

export const listTasksQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  category: z.enum(CATEGORIES).optional(),
  overdue: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  sortBy: z.enum(SORT_FIELDS).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
