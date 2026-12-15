import { Task, PRIORITIES, STATUSES, CATEGORIES } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Every query is scoped by owner, so a user can never read or change another
// user's task, even by guessing its id (they get a 404, not a 403, so ids don't leak).
async function findOwnedTask(id, userId) {
  const task = await Task.findOne({ _id: id, owner: userId });
  if (!task) throw ApiError.notFound('Task not found');
  return task;
}

export async function listTasks(req, res) {
  const { search, status, priority, category, overdue, sortBy, order, page, limit } = req.valid.query;
  const filter = { owner: req.user._id };

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (overdue) {
    filter.dueDate = { $lt: new Date() };
    filter.status = { $ne: 'done' };
  }
  if (search) {
    // Case-insensitive substring match; the user's input is escaped so it
    // can't inject regex syntax.
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }

  const dir = order === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  // Two sort keys need computed fields, so listing uses an aggregation:
  //  - priority is stored as a string; sort by its rank, not alphabetically
  //  - tasks without a deadline always go last when sorting by due date
  const sort =
    sortBy === 'priority'
      ? { _rank: dir, createdAt: -1 }
      : sortBy === 'dueDate'
        ? { _noDue: 1, dueDate: dir, createdAt: -1 }
        : { [sortBy]: dir, _id: -1 };

  const [rows, total] = await Promise.all([
    Task.aggregate([
      { $match: filter },
      {
        $addFields: {
          _rank: { $indexOfArray: [PRIORITIES, '$priority'] },
          _noDue: { $cond: [{ $ifNull: ['$dueDate', false] }, 0, 1] },
        },
      },
      { $sort: sort },
      { $skip: skip },
      { $limit: limit },
      { $project: { _rank: 0, _noDue: 0 } },
    ]),
    Task.countDocuments(filter),
  ]);
  const tasks = rows.map((row) => Task.hydrate(row));

  res.json({
    tasks,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function getTask(req, res) {
  res.json({ task: await findOwnedTask(req.valid.params.id, req.user._id) });
}

export async function createTask(req, res) {
  const task = await Task.create({ ...req.valid.body, owner: req.user._id });
  res.status(201).json({ task });
}

export async function updateTask(req, res) {
  const task = await findOwnedTask(req.valid.params.id, req.user._id);
  task.set(req.valid.body);
  await task.save(); // save() (not findOneAndUpdate) so the completedAt hook runs
  res.json({ task });
}

export async function deleteTask(req, res) {
  const result = await Task.deleteOne({ _id: req.valid.params.id, owner: req.user._id });
  if (result.deletedCount === 0) throw ApiError.notFound('Task not found');
  res.status(204).end();
}

export async function getStats(req, res) {
  const owner = req.user._id;
  const now = new Date();

  const [facets] = await Task.aggregate([
    { $match: { owner } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        overdue: [
          { $match: { status: { $ne: 'done' }, dueDate: { $lt: now } } },
          { $count: 'count' },
        ],
        dueThisWeek: [
          {
            $match: {
              status: { $ne: 'done' },
              dueDate: { $gte: now, $lt: new Date(now.getTime() + 7 * 864e5) },
            },
          },
          { $count: 'count' },
        ],
        completedLast7Days: [
          { $match: { completedAt: { $gte: new Date(now.getTime() - 7 * 864e5) } } },
          { $count: 'count' },
        ],
      },
    },
  ]);

  // Always return every key, even with zero tasks, so the client can render without guards.
  const toMap = (rows, keys) =>
    Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count ?? 0]));

  const byStatus = toMap(facets.byStatus, STATUSES);
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  res.json({
    stats: {
      total,
      byStatus,
      byPriority: toMap(facets.byPriority, PRIORITIES),
      byCategory: toMap(facets.byCategory, CATEGORIES),
      overdue: facets.overdue[0]?.count ?? 0,
      dueThisWeek: facets.dueThisWeek[0]?.count ?? 0,
      completedLast7Days: facets.completedLast7Days[0]?.count ?? 0,
      completionRate: total ? Math.round((byStatus.done / total) * 100) : 0,
    },
  });
}
