import { z } from 'zod';
import { CATEGORIES, PRIORITIES } from '../../models/Task.js';

// Shared output contracts. Both the Claude provider and the mock provider
// must return data matching these, so the API response shape never depends
// on which provider is active.

export const descriptionResult = z.object({
  description: z.string().describe('2-4 sentence actionable task description'),
  suggestedPriority: z.enum(PRIORITIES),
  suggestedCategory: z.enum(CATEGORIES),
  estimatedMinutes: z.number().int().describe('Rough effort estimate in minutes'),
});

export const breakdownResult = z.object({
  subtasks: z
    .array(z.object({ title: z.string().describe('Short imperative step, max ~12 words') }))
    .describe('3-8 ordered, concrete steps'),
  tip: z.string().describe('One practical tip for completing the task'),
});

export const suggestionsResult = z.object({
  summary: z.string().describe('One-sentence overview of the workload'),
  suggestions: z
    .array(
      z.object({
        title: z.string().describe('Short headline for the suggestion'),
        detail: z.string().describe('1-2 sentences explaining what to do and why'),
        taskId: z.string().nullable().describe('id of the task this refers to, or null'),
      })
    )
    .describe('Up to 3 prioritized recommendations'),
});
