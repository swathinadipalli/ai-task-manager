import { ai } from '../services/ai/index.js';
import { Task } from '../models/Task.js';

const MAX_TASKS_FOR_SUGGESTIONS = 30;

export async function generateDescription(req, res) {
  const result = await ai.generateDescription(req.valid.body);
  res.json({ provider: ai.name, result });
}

export async function breakdownTask(req, res) {
  const result = await ai.breakdownTask(req.valid.body);
  res.json({ provider: ai.name, result });
}

export async function suggestFocus(req, res) {
  // Only send the fields the model needs, and only the user's own open tasks.
  const open = await Task.find({ owner: req.user._id, status: { $ne: 'done' } })
    .sort({ dueDate: 1, createdAt: -1 })
    .limit(MAX_TASKS_FOR_SUGGESTIONS)
    .lean();

  const tasks = open.map((t) => ({
    id: t._id.toString(),
    title: t.title,
    priority: t.priority,
    status: t.status,
    category: t.category,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
  }));

  if (tasks.length === 0) {
    return res.json({
      provider: ai.name,
      result: { summary: 'You have no open tasks. Add one to get suggestions.', suggestions: [] },
    });
  }

  const result = await ai.suggestFocus({ tasks, now: new Date() });
  // Drop any taskId the model invented that isn't one of the user's tasks.
  const ids = new Set(tasks.map((t) => t.id));
  result.suggestions = result.suggestions
    .slice(0, 3)
    .map((s) => ({ ...s, taskId: s.taskId && ids.has(s.taskId) ? s.taskId : null }));

  res.json({ provider: ai.name, result });
}

export function status(_req, res) {
  res.json({ provider: ai.name, model: ai.model });
}
