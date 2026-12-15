/**
 * MOCK AI PROVIDER
 * ----------------
 * Used automatically when ANTHROPIC_API_KEY is not set (or AI_PROVIDER=mock).
 * It does NOT call any external service. It produces deterministic,
 * rule-based output from keywords in the task title, so the app's AI features
 * stay fully usable in development, tests and demos without an API key.
 *
 * It returns exactly the same shapes as the Claude provider (see schemas.js),
 * so the client cannot tell the difference apart from the `provider` field.
 */

const RULES = [
  {
    match: /\b(bug|fix|error|crash|issue|debug)\b/i,
    category: 'work',
    priority: 'high',
    minutes: 90,
    steps: [
      'Reproduce the problem reliably',
      'Check logs and recent changes for the cause',
      'Write a failing test that captures the bug',
      'Implement the fix',
      'Run the full test suite',
      'Deploy and confirm the fix in production',
    ],
  },
  {
    match: /\b(report|presentation|slides|document|write|draft|blog|article|essay)\b/i,
    category: 'work',
    priority: 'medium',
    minutes: 120,
    steps: [
      'Define the audience and the key message',
      'Collect the data and sources you need',
      'Write an outline',
      'Draft the full content',
      'Review, edit and tighten',
      'Share for feedback and finalise',
    ],
  },
  {
    match: /\b(study|exam|learn|course|revise|read|chapter|homework)\b/i,
    category: 'study',
    priority: 'medium',
    minutes: 150,
    steps: [
      'List the topics to cover',
      'Gather notes and study material',
      'Study one topic per focused 45-minute session',
      'Summarise each topic in your own words',
      'Practise with past questions or exercises',
      'Review weak areas',
    ],
  },
  {
    match: /\b(gym|workout|run|exercise|doctor|health|diet|meditat)\w*/i,
    category: 'health',
    priority: 'medium',
    minutes: 60,
    steps: [
      'Pick a specific time in your calendar',
      'Prepare what you need in advance',
      'Do the activity',
      'Log how it went',
    ],
  },
  {
    match: /\b(pay|bill|tax|budget|invoice|bank|expense|rent)\w*/i,
    category: 'finance',
    priority: 'high',
    minutes: 45,
    steps: [
      'Gather the relevant statements and documents',
      'Check the amounts and the due date',
      'Make the payment or submission',
      'Save the receipt or confirmation',
    ],
  },
  {
    match: /\b(clean|shop|grocer|move|plan|trip|travel|birthday|party|call)\w*/i,
    category: 'personal',
    priority: 'low',
    minutes: 60,
    steps: [
      'Write down what needs to happen',
      'Check what you already have and what is missing',
      'Book or buy anything required',
      'Do it',
      'Tidy up any loose ends',
    ],
  },
];

const DEFAULT_RULE = {
  category: 'other',
  priority: 'medium',
  minutes: 60,
  steps: [
    'Clarify what "done" looks like',
    'List the information or resources you need',
    'Do the first concrete piece of work',
    'Complete the remaining work',
    'Review the result against the definition of done',
  ],
};

const URGENT = /\b(urgent|asap|immediately|today|critical|deadline)\b/i;

function ruleFor(text) {
  return RULES.find((r) => r.match.test(text)) ?? DEFAULT_RULE;
}

// Simulate network latency so loading states in the UI are visible in demos.
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export function createMockProvider({ latencyMs = 600 } = {}) {
  return {
    name: 'mock',
    model: 'rule-based-mock',

    async generateDescription({ title, context }) {
      await delay(latencyMs);
      const rule = ruleFor(`${title} ${context}`);
      const t = title.trim().replace(/\.$/, '');
      return {
        description:
          `Goal: ${t}. ` +
          `Start by clarifying the expected outcome, then work through it in focused blocks. ` +
          (context ? `Keep in mind: ${context.trim().replace(/\.$/, '')}. ` : '') +
          `Mark it done once the result has been checked.`,
        suggestedPriority: URGENT.test(`${title} ${context}`) ? 'urgent' : rule.priority,
        suggestedCategory: rule.category,
        estimatedMinutes: rule.minutes,
      };
    },

    async breakdownTask({ title, description }) {
      await delay(latencyMs);
      const rule = ruleFor(`${title} ${description}`);
      return {
        subtasks: rule.steps.map((s) => ({ title: s })),
        tip: 'Block time in your calendar for the first step. Starting is usually the hardest part.',
      };
    },

    async suggestFocus({ tasks, now }) {
      await delay(latencyMs);
      const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
      const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);
      const sorted = [...tasks].sort(
        (a, b) =>
          rank[a.priority] - rank[b.priority] ||
          (a.dueDate ? new Date(a.dueDate) : Infinity) - (b.dueDate ? new Date(b.dueDate) : Infinity)
      );

      const suggestions = [];
      for (const t of overdue.slice(0, 1)) {
        suggestions.push({
          title: `Clear the overdue task "${t.title}"`,
          detail: 'It is past its deadline. Finish it or move the date so your list stays honest.',
          taskId: t.id,
        });
      }
      for (const t of sorted) {
        if (suggestions.length >= 3) break;
        if (suggestions.some((s) => s.taskId === t.id)) continue;
        suggestions.push({
          title: `Work on "${t.title}"`,
          detail: `It is ${t.priority} priority${t.dueDate ? ` and due ${t.dueDate.slice(0, 10)}` : ''}.`,
          taskId: t.id,
        });
      }

      return {
        summary: tasks.length
          ? `You have ${tasks.length} open task${tasks.length === 1 ? '' : 's'}` +
            (overdue.length ? `, ${overdue.length} overdue.` : '.')
          : 'You have no open tasks. Nice work!',
        suggestions,
      };
    },
  };
}
