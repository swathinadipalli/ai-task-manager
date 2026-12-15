import { useCallback, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTasks } from '../hooks/useTasks';
import { useDebounce } from '../hooks/useDebounce';
import { Button, EmptyState, ErrorState, Modal, Spinner } from '../components/ui';
import { StatsOverview } from '../components/stats/StatsOverview';
import { AiSuggestions } from '../components/ai/AiSuggestions';
import { TaskFilters } from '../components/tasks/TaskFilters';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskForm } from '../components/tasks/TaskForm';
import { DEFAULT_FILTERS, STATUS_LABELS } from '../utils/constants';

const PAGE_SIZE = 10;

export default function DashboardPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null); // null | { task?: Task }
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce only the search text so dropdown changes apply immediately.
  const search = useDebounce(filters.search);
  const query = useMemo(() => {
    const [sortBy, order] = filters.sort.split(':');
    return {
      search,
      status: filters.status,
      priority: filters.priority,
      category: filters.category,
      sortBy,
      order,
      page,
      limit: PAGE_SIZE,
    };
  }, [search, filters.status, filters.priority, filters.category, filters.sort, page]);

  const { tasks, pagination, stats, status, error, refresh, create, update, remove } = useTasks(query);
  const tasksById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const changeFilters = (next) => {
    setFilters(next);
    setPage(1);
  };

  const handleStatusChange = useCallback(
    async (task, next) => {
      try {
        await update(task.id, { status: next });
        if (next === 'done') toast.success(`Completed "${task.title}"`);
      } catch (err) {
        toast.error(err.message);
      }
    },
    [update]
  );

  async function handleSave(values) {
    setSaving(true);
    try {
      if (editor.task) {
        await update(editor.task.id, values);
        toast.success('Task updated');
      } else {
        await create(values);
        toast.success('Task created');
      }
      setEditor(null);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await remove(toDelete.id);
      toast.success('Task deleted');
      setToDelete(null);
      // If we just deleted the last item on this page, step back a page.
      if (tasks.length === 1 && page > 1) setPage((p) => p - 1);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const isFiltered = Boolean(filters.search || filters.status || filters.priority || filters.category);
  const firstName = user.name.split(' ')[0];

  return (
    <div className="dashboard">
      <div className="page-head">
        <div>
          <h1>Hi, {firstName} 👋</h1>
          <p className="muted">
            {stats
              ? stats.total === 0
                ? "Let's add your first task."
                : `You have ${stats.byStatus.todo + stats.byStatus.in_progress} open tasks.`
              : 'Loading your tasks…'}
          </p>
        </div>
        <Button onClick={() => setEditor({})}>+ New task</Button>
      </div>

      {status === 'loading' && !stats ? (
        <div className="page-center">
          <Spinner size="lg" label="Loading dashboard" />
        </div>
      ) : status === 'error' && !stats ? (
        <ErrorState message={error?.message} onRetry={refresh} />
      ) : (
        <>
          <StatsOverview stats={stats} />

          <div className="board">
            <section className="card task-panel" aria-labelledby="tasks-heading">
              <div className="task-panel-head">
                <h2 id="tasks-heading">Tasks</h2>
                {pagination && <span className="muted small">{pagination.total} found</span>}
              </div>
              <TaskFilters filters={filters} onChange={changeFilters} />

              {status === 'error' && (
                <div className="alert alert-error" role="alert">
                  Could not refresh tasks: {error?.message}{' '}
                  <button className="link-btn" onClick={refresh}>
                    Retry
                  </button>
                </div>
              )}

              {tasks.length === 0 ? (
                isFiltered ? (
                  <EmptyState icon="🔍" title="No matching tasks">
                    Try a different search or clear the filters.
                  </EmptyState>
                ) : (
                  <EmptyState
                    title="No tasks yet"
                    action={<Button onClick={() => setEditor({})}>Create your first task</Button>}
                  >
                    Add a task, and let AI write the description and split it into steps.
                  </EmptyState>
                )
              ) : (
                <div className="task-list">
                  {tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onEdit={(t) => setEditor({ task: t })}
                      onDelete={setToDelete}
                      onStatusChange={handleStatusChange}
                    />
                  ))}
                </div>
              )}

              {pagination && pagination.pages > 1 && (
                <nav className="pagination" aria-label="Pagination">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    ← Prev
                  </Button>
                  <span className="muted small">
                    Page {pagination.page} of {pagination.pages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= pagination.pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next →
                  </Button>
                </nav>
              )}
            </section>

            <aside className="side">
              <AiSuggestions
                tasksById={tasksById}
                hasTasks={stats ? stats.total - stats.byStatus.done > 0 : false}
                onOpenTask={(task) => setEditor({ task })}
              />
              {stats && stats.total > 0 && (
                <div className="card">
                  <h3>Status breakdown</h3>
                  <ul className="status-list">
                    {Object.entries(stats.byStatus).map(([k, v]) => (
                      <li key={k}>
                        <button
                          className={`link-btn ${filters.status === k ? 'is-active' : ''}`}
                          onClick={() => changeFilters({ ...filters, status: filters.status === k ? '' : k })}
                        >
                          {STATUS_LABELS[k]}
                        </button>
                        <span>{v}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </>
      )}

      <Modal
        open={Boolean(editor)}
        title={editor?.task ? 'Edit task' : 'New task'}
        onClose={() => !saving && setEditor(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditor(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="task-form" loading={saving}>
              {editor?.task ? 'Save changes' : 'Create task'}
            </Button>
          </>
        }
      >
        {editor && <TaskForm key={editor.task?.id ?? 'new'} formId="task-form" task={editor.task} onSubmit={handleSave} />}
      </Modal>

      <Modal
        open={Boolean(toDelete)}
        title="Delete task?"
        onClose={() => !deleting && setToDelete(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>
              Delete
            </Button>
          </>
        }
      >
        <p>
          “{toDelete?.title}” will be permanently deleted. This can’t be undone.
        </p>
      </Modal>
    </div>
  );
}
