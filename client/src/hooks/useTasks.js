import { useCallback, useEffect, useState } from 'react';
import { tasksApi } from '../api';

/**
 * Loads the task list for the given filters plus dashboard stats, and exposes
 * mutations that keep both in sync.
 */
export function useTasks(filters) {
  const [data, setData] = useState({ tasks: [], pagination: null });
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => {
    // Show the spinner again when retrying after a failed first load.
    setStatus((s) => (s === 'error' ? 'loading' : s));
    setVersion((v) => v + 1);
  }, []);

  // Re-fetch whenever filters change. AbortController drops stale responses
  // when the user types quickly in the search box.
  const filtersKey = JSON.stringify(filters);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([tasksApi.list(JSON.parse(filtersKey), controller.signal), tasksApi.stats()])
      .then(([list, s]) => {
        setData(list);
        setStats(s.stats);
        setError(null);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setStatus('error');
      });
    return () => controller.abort();
  }, [filtersKey, version]);

  const create = useCallback(
    async (input) => {
      const { task } = await tasksApi.create(input);
      refresh();
      return task;
    },
    [refresh]
  );

  const update = useCallback(
    async (id, patch) => {
      // Optimistic update so status toggles and subtask ticks feel instant.
      setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
      try {
        const { task } = await tasksApi.update(id, patch);
        refresh();
        return task;
      } catch (err) {
        refresh(); // roll back to server state
        throw err;
      }
    },
    [refresh]
  );

  const remove = useCallback(
    async (id) => {
      await tasksApi.remove(id);
      refresh();
    },
    [refresh]
  );

  return { ...data, stats, status, error, refresh, create, update, remove };
}
