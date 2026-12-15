import { memo } from 'react';
import { Badge } from '../ui';
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '../../utils/constants';
import { formatDue, isOverdue } from '../../utils/format';

const PRIORITY_TONE = { low: 'neutral', medium: 'info', high: 'warn', urgent: 'danger' };
const NEXT_STATUS = { todo: 'in_progress', in_progress: 'done', done: 'todo' };

export const TaskCard = memo(function TaskCard({ task, onEdit, onDelete, onStatusChange }) {
  const overdue = isOverdue(task);
  const doneSubtasks = task.subtasks.filter((s) => s.done).length;

  return (
    <article className={`task-card status-${task.status} ${overdue ? 'is-overdue' : ''}`}>
      <button
        className={`status-toggle status-${task.status}`}
        onClick={() => onStatusChange(task, NEXT_STATUS[task.status])}
        aria-label={`Status: ${STATUS_LABELS[task.status]}. Change to ${STATUS_LABELS[NEXT_STATUS[task.status]]}`}
        title={`Mark as ${STATUS_LABELS[NEXT_STATUS[task.status]]}`}
      >
        {task.status === 'done' ? '✓' : task.status === 'in_progress' ? '◐' : ''}
      </button>

      <div className="task-main">
        <button className="task-title" onClick={() => onEdit(task)}>
          {task.title}
        </button>
        {task.description && <p className="task-desc">{task.description}</p>}

        <div className="task-meta">
          <Badge tone={PRIORITY_TONE[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
          <Badge>{CATEGORY_LABELS[task.category]}</Badge>
          <span className="meta-status">{STATUS_LABELS[task.status]}</span>
          {task.dueDate && (
            <span className={`meta-due ${overdue ? 'text-danger' : ''}`}>📅 {formatDue(task.dueDate, { done: task.status === 'done' })}</span>
          )}
          {task.subtasks.length > 0 && (
            <span className="meta-subtasks">
              ☑ {doneSubtasks}/{task.subtasks.length}
            </span>
          )}
          {task.aiGenerated && <span className="meta-ai" title="Created with AI assistance">✨ AI</span>}
        </div>

        {task.subtasks.length > 0 && (
          <div className="mini-progress" aria-hidden>
            <div style={{ width: `${(doneSubtasks / task.subtasks.length) * 100}%` }} />
          </div>
        )}
      </div>

      <div className="task-actions">
        <button className="icon-btn" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}>
          ✎
        </button>
        <button className="icon-btn danger" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}>
          🗑
        </button>
      </div>
    </article>
  );
});
