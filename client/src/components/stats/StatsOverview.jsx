import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '../../utils/constants';

// Hex values (not CSS variables) because they are passed to SVG attributes.
const STATUS_COLORS = { todo: '#94a3b8', in_progress: '#3b82f6', done: '#22c55e' };
const PRIORITY_COLORS = { low: '#94a3b8', medium: '#3b82f6', high: '#f59e0b', urgent: '#ef4444' };

function StatCard({ label, value, sub, tone }) {
  return (
    <div className={`stat-card ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

export function StatsOverview({ stats }) {
  if (!stats) return null;

  const statusData = Object.entries(stats.byStatus)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ key: k, name: STATUS_LABELS[k], value: v }));
  const priorityData = Object.entries(stats.byPriority).map(([k, v]) => ({
    key: k,
    name: PRIORITY_LABELS[k],
    value: v,
  }));
  const topCategory = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1])[0];

  return (
    <section className="stats" aria-label="Task statistics">
      <div className="stat-grid">
        <StatCard label="Total tasks" value={stats.total} sub={`${stats.byStatus.in_progress} in progress`} />
        <StatCard
          label="Completed"
          value={`${stats.completionRate}%`}
          sub={`${stats.completedLast7Days} done in the last 7 days`}
          tone="good"
        />
        <StatCard label="Due this week" value={stats.dueThisWeek} sub="Open tasks" />
        <StatCard
          label="Overdue"
          value={stats.overdue}
          sub={stats.overdue ? 'Needs attention' : 'All on track'}
          tone={stats.overdue ? 'bad' : undefined}
        />
      </div>

      {stats.total > 0 && (
        <div className="chart-grid">
          <div className="card chart-card">
            <h3>Progress</h3>
            <div className="progress" aria-label={`${stats.completionRate}% complete`}>
              <div className="progress-bar" style={{ width: `${stats.completionRate}%` }} />
            </div>
            <div className="chart-row">
              <div className="donut">
                <PieChart width={140} height={140}>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={60} paddingAngle={2}>
                    {statusData.map((d) => (
                      <Cell key={d.key} fill={STATUS_COLORS[d.key]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </div>
              <ul className="legend">
                {Object.entries(stats.byStatus).map(([k, v]) => (
                  <li key={k}>
                    <span className="dot" style={{ background: STATUS_COLORS[k] }} />
                    {STATUS_LABELS[k]} <strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card chart-card">
            <h3>By priority</h3>
            <ResponsiveContainer width="100%" height={170}>
              <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip cursor={{ fill: 'rgba(148,163,184,0.15)' }} />
                <Bar dataKey="value" name="Tasks" radius={[6, 6, 0, 0]}>
                  {priorityData.map((d) => (
                    <Cell key={d.key} fill={PRIORITY_COLORS[d.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {topCategory?.[1] > 0 && (
              <p className="muted small">
                Most tasks are in <strong>{CATEGORY_LABELS[topCategory[0]]}</strong> ({topCategory[1]}).
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
