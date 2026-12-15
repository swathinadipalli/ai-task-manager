import { z } from 'zod';

export const generateDescriptionSchema = z.object({
  title: z.string().trim().min(3, 'Give the task a title of at least 3 characters').max(120),
  context: z.string().trim().max(1000).optional().default(''),
});

export const breakdownSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(5000).optional().default(''),
});
