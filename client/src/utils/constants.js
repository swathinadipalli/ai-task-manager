// Mirrors the enums in server/src/models/Task.js.
export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const STATUSES = ['todo', 'in_progress', 'done'];
export const CATEGORIES = ['work', 'personal', 'study', 'health', 'finance', 'other'];

export const STATUS_LABELS = { todo: 'To do', in_progress: 'In progress', done: 'Done' };
export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
export const CATEGORY_LABELS = {
  work: 'Work',
  personal: 'Personal',
  study: 'Study',
  health: 'Health',
  finance: 'Finance',
  other: 'Other',
};

export const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'dueDate:asc', label: 'Due date (soonest)' },
  { value: 'priority:desc', label: 'Priority (highest)' },
  { value: 'title:asc', label: 'Title (A-Z)' },
];

export const DEFAULT_FILTERS = {
  search: '',
  status: '',
  priority: '',
  category: '',
  sort: 'createdAt:desc',
};
