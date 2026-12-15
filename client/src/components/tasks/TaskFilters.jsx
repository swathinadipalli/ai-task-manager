import {
  DEFAULT_FILTERS,
  CATEGORIES,
  CATEGORY_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  SORT_OPTIONS,
  STATUSES,
  STATUS_LABELS,
} from '../../utils/constants';

function Select({ label, value, onChange, options, allLabel }) {
  return (
    <label className="filter">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const toOptions = (values, labels) => values.map((v) => ({ value: v, label: labels[v] }));

export function TaskFilters({ filters, onChange }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value });
  const isFiltered =
    filters.search || filters.status || filters.priority || filters.category;

  return (
    <div className="filters" role="search">
      <input
        type="search"
        className="filter-search"
        placeholder="Search tasks…"
        aria-label="Search tasks"
        value={filters.search}
        onChange={(e) => set('search')(e.target.value)}
      />
      <Select
        label="Status"
        value={filters.status}
        onChange={set('status')}
        options={toOptions(STATUSES, STATUS_LABELS)}
        allLabel="All statuses"
      />
      <Select
        label="Priority"
        value={filters.priority}
        onChange={set('priority')}
        options={toOptions(PRIORITIES, PRIORITY_LABELS)}
        allLabel="All priorities"
      />
      <Select
        label="Category"
        value={filters.category}
        onChange={set('category')}
        options={toOptions(CATEGORIES, CATEGORY_LABELS)}
        allLabel="All categories"
      />
      <Select label="Sort by" value={filters.sort} onChange={set('sort')} options={SORT_OPTIONS} />
      {isFiltered && (
        <button className="link-btn" onClick={() => onChange({ ...DEFAULT_FILTERS, sort: filters.sort })}>
          Clear filters
        </button>
      )}
    </div>
  );
}
