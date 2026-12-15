import { User } from '../src/models/User.js';
import { Task } from '../src/models/Task.js';

export const DEMO_USER = { name: 'Demo User', email: 'demo@taskflow.dev', password: 'demo1234' };

const days = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(23, 59, 59, 0);
  return d;
};

/** Creates (or resets) a demo account with a realistic spread of tasks. */
export async function seedDemoData() {
  await User.deleteOne({ email: DEMO_USER.email });
  const user = await User.create(DEMO_USER);
  await Task.deleteMany({ owner: user._id });

  const tasks = [
    { title: 'Prepare Q3 sales report', priority: 'high', category: 'work', status: 'in_progress', dueDate: days(2),
      description: 'Compile regional sales numbers and highlight the top three trends for the leadership review.',
      subtasks: [{ title: 'Export data from CRM', done: true }, { title: 'Build charts', done: true }, { title: 'Write summary', done: false }] },
    { title: 'Fix login redirect bug', priority: 'urgent', category: 'work', status: 'todo', dueDate: days(-1),
      description: 'Users are sent to a blank page after signing in on Safari.' },
    { title: 'Pay electricity bill', priority: 'high', category: 'finance', status: 'todo', dueDate: days(4) },
    { title: 'Study chapter 5: Graph algorithms', priority: 'medium', category: 'study', status: 'todo', dueDate: days(6) },
    { title: 'Book dentist appointment', priority: 'low', category: 'health', status: 'todo' },
    { title: 'Plan weekend trip', priority: 'low', category: 'personal', status: 'todo', dueDate: days(10) },
    { title: 'Code review for payments PR', priority: 'medium', category: 'work', status: 'done', dueDate: days(-2) },
    { title: 'Morning run 5k', priority: 'medium', category: 'health', status: 'done' },
  ];
  for (const t of tasks) await Task.create({ ...t, owner: user._id }); // create() runs hooks (completedAt)
  return { user, count: tasks.length };
}
