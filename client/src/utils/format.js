const DAY = 24 * 60 * 60 * 1000;

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** "Due today", "Due tomorrow", "Due in 3 days", "2 days overdue", or a short date. */
export function formatDue(iso, { done = false } = {}) {
  if (!iso) return null;
  if (done) return `Due ${new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  const diff = Math.round((startOfDay(iso) - startOfDay(new Date())) / DAY);
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  if (diff === -1) return '1 day overdue';
  if (diff < 0) return `${-diff} days overdue`;
  if (diff <= 7) return `Due in ${diff} days`;
  return `Due ${new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

export function isOverdue(task) {
  return Boolean(task.dueDate) && task.status !== 'done' && startOfDay(task.dueDate) < startOfDay(new Date());
}

/** ISO string -> value for <input type="date"> (local date). */
export function toDateInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatMinutes(m) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/**
 * <input type="date"> value -> ISO string at the END of that local day,
 * so a task "due on the 5th" is not overdue until the 5th is over,
 * whatever the user's timezone.
 */
export function fromDateInput(value) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59).toISOString();
}
