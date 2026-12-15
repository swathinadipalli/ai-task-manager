import { useState } from 'react';
import { aiApi } from '../../api';
import { Button, Field } from '../ui';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
} from '../../utils/constants';
import { formatMinutes, fromDateInput, toDateInput } from '../../utils/format';

const EMPTY = {
  title: '',
  description: '',
  priority: 'medium',
  status: 'todo',
  category: 'other',
  dueDate: '',
  subtasks: [],
  aiGenerated: false,
};

function toFormValues(task) {
  if (!task) return EMPTY;
  return {
    title: task.title,
    description: task.description ?? '',
    priority: task.priority,
    status: task.status,
    category: task.category,
    dueDate: toDateInput(task.dueDate),
    subtasks: task.subtasks.map(({ title, done }) => ({ title, done })),
    aiGenerated: task.aiGenerated,
  };
}

/**
 * Create / edit form with two AI helpers:
 *  - "Generate description": fills description and suggests priority/category
 *  - "Break into steps": proposes subtasks the user can keep or edit
 */
export function TaskForm({ task, onSubmit, formId }) {
  const [values, setValues] = useState(() => toFormValues(task));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [newSubtask, setNewSubtask] = useState('');
  const [ai, setAi] = useState({ loading: null, error: '', hint: '' });

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function runAi(kind) {
    if (values.title.trim().length < 3) {
      setErrors((e) => ({ ...e, title: 'Enter a title (3+ characters) so the AI knows what the task is' }));
      return;
    }
    setAi({ loading: kind, error: '', hint: '' });
    try {
      if (kind === 'describe') {
        const { result } = await aiApi.describe({ title: values.title, context: values.description });
        setValues((v) => ({
          ...v,
          description: result.description,
          priority: result.suggestedPriority,
          category: result.suggestedCategory,
          aiGenerated: true,
        }));
        setAi({
          loading: null,
          error: '',
          hint: `AI suggested ${PRIORITY_LABELS[result.suggestedPriority]} priority, ${CATEGORY_LABELS[result.suggestedCategory]} category, about ${formatMinutes(result.estimatedMinutes)} of work. Edit anything you like.`,
        });
      } else {
        const { result } = await aiApi.breakdown({ title: values.title, description: values.description });
        setValues((v) => ({
          ...v,
          // Keep existing subtasks and append new ones, skipping duplicates.
          subtasks: [
            ...v.subtasks,
            ...result.subtasks
              .filter((s) => !v.subtasks.some((x) => x.title.toLowerCase() === s.title.toLowerCase()))
              .map((s) => ({ title: s.title, done: false })),
          ].slice(0, 50),
          aiGenerated: true,
        }));
        setAi({ loading: null, error: '', hint: `💡 ${result.tip}` });
      }
    } catch (err) {
      setAi({ loading: null, error: err.message, hint: '' });
    }
  }

  function addSubtask() {
    const title = newSubtask.trim();
    if (!title) return;
    setValues((v) => ({ ...v, subtasks: [...v.subtasks, { title, done: false }] }));
    setNewSubtask('');
  }

  function updateSubtask(i, patch) {
    setValues((v) => ({ ...v, subtasks: v.subtasks.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!values.title.trim()) {
      setErrors({ title: 'Title is required' });
      return;
    }
    setErrors({});
    setSubmitError('');
    try {
      await onSubmit({ ...values, title: values.title.trim(), dueDate: fromDateInput(values.dueDate) });
    } catch (err) {
      if (err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      setSubmitError(err.message);
    }
  }

  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="stack task-form">
      {submitError && (
        <div className="alert alert-error" role="alert">
          {submitError}
        </div>
      )}

      <Field label="Title" error={errors.title}>
        {(p) => (
          <input {...p} value={values.title} onChange={set('title')} maxLength={120} placeholder="e.g. Prepare Q3 report" autoFocus />
        )}
      </Field>

      <div className="ai-actions">
        <Button type="button" variant="ai" size="sm" loading={ai.loading === 'describe'} disabled={!!ai.loading} onClick={() => runAi('describe')}>
          ✨ Generate description
        </Button>
        <Button type="button" variant="ai" size="sm" loading={ai.loading === 'breakdown'} disabled={!!ai.loading} onClick={() => runAi('breakdown')}>
          ✨ Break into steps
        </Button>
      </div>
      {ai.loading && <p className="ai-note">AI is working on it…</p>}
      {ai.error && (
        <div className="alert alert-error" role="alert">
          {ai.error}
        </div>
      )}
      {ai.hint && <div className="alert alert-ai">{ai.hint}</div>}

      <Field label="Description" error={errors.description}>
        {(p) => <textarea {...p} rows={4} value={values.description} onChange={set('description')} maxLength={5000} placeholder="Optional details, or let AI write it" />}
      </Field>

      <div className="form-grid">
        <Field label="Priority" error={errors.priority}>
          {(p) => (
            <select {...p} value={values.priority} onChange={set('priority')}>
              {PRIORITIES.map((v) => (
                <option key={v} value={v}>{PRIORITY_LABELS[v]}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Status" error={errors.status}>
          {(p) => (
            <select {...p} value={values.status} onChange={set('status')}>
              {STATUSES.map((v) => (
                <option key={v} value={v}>{STATUS_LABELS[v]}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Category" error={errors.category}>
          {(p) => (
            <select {...p} value={values.category} onChange={set('category')}>
              {CATEGORIES.map((v) => (
                <option key={v} value={v}>{CATEGORY_LABELS[v]}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Deadline" error={errors.dueDate}>
          {(p) => <input {...p} type="date" value={values.dueDate} onChange={set('dueDate')} />}
        </Field>
      </div>

      <fieldset className="subtasks">
        <legend>Steps {values.subtasks.length > 0 && `(${values.subtasks.filter((s) => s.done).length}/${values.subtasks.length})`}</legend>
        {values.subtasks.length === 0 && <p className="muted small">No steps yet. Add your own or let AI break the task down.</p>}
        <ul>
          {values.subtasks.map((s, i) => (
            <li key={i} className="subtask">
              <input type="checkbox" checked={s.done} onChange={(e) => updateSubtask(i, { done: e.target.checked })} aria-label={`Mark "${s.title}" done`} />
              <input className="subtask-input" value={s.title} maxLength={200} onChange={(e) => updateSubtask(i, { title: e.target.value })} aria-label={`Step ${i + 1}`} />
              <button type="button" className="icon-btn" aria-label={`Remove "${s.title}"`} onClick={() => setValues((v) => ({ ...v, subtasks: v.subtasks.filter((_, j) => j !== i) }))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
        <div className="subtask-add">
          <input
            value={newSubtask}
            onChange={(e) => setNewSubtask(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSubtask();
              }
            }}
            placeholder="Add a step and press Enter"
            maxLength={200}
            aria-label="New step"
          />
          <Button type="button" variant="secondary" size="sm" onClick={addSubtask}>
            Add
          </Button>
        </div>
      </fieldset>

    </form>
  );
}
