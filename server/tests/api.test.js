// Integration tests: real Express app + real (in-memory) MongoDB + mock AI provider.
// Run with: npm test
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo, request, app, disconnectDB;

before(async () => {
  mongo = await MongoMemoryServer.create();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: mongo.getUri('taskflow-test'),
    JWT_SECRET: 'test-secret-that-is-definitely-at-least-32-chars',
    AI_PROVIDER: 'mock',
  });
  // Import after env is set, since config is validated at import time.
  ({ default: request } = await import('supertest'));
  const db = await import('../src/config/db.js');
  disconnectDB = db.disconnectDB;
  await db.connectDB();
  app = (await import('../src/app.js')).createApp();
});

after(async () => {
  await disconnectDB();
  await mongo.stop();
});

async function registerUser(email = `u${Date.now()}${Math.random()}@test.dev`) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'secret123' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { token: res.body.token, user: res.body.user, email };
}

describe('auth', () => {
  test('register returns a token and never the password', async () => {
    const { token, user } = await registerUser();
    assert.ok(token);
    assert.equal(user.password, undefined);
  });

  test('rejects weak passwords with field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A B', email: 'weak@test.dev', password: 'short' });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.some((d) => d.field === 'password'));
  });

  test('rejects duplicate email', async () => {
    const { email } = await registerUser();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dup', email, password: 'secret123' });
    assert.equal(res.status, 409);
  });

  test('login works and wrong password is rejected', async () => {
    const { email } = await registerUser();
    const ok = await request(app).post('/api/auth/login').send({ email, password: 'secret123' });
    assert.equal(ok.status, 200);
    const bad = await request(app).post('/api/auth/login').send({ email, password: 'nope12345' });
    assert.equal(bad.status, 401);
  });

  test('private routes require a valid token', async () => {
    assert.equal((await request(app).get('/api/tasks')).status, 401);
    const res = await request(app).get('/api/tasks').set('Authorization', 'Bearer garbage');
    assert.equal(res.status, 401);
  });
});

describe('tasks', () => {
  test('full CRUD lifecycle', async () => {
    const { token } = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };

    const created = await request(app)
      .post('/api/tasks')
      .set(auth)
      .send({ title: 'Write report', priority: 'high', category: 'work', dueDate: '2030-01-01' });
    assert.equal(created.status, 201);
    const id = created.body.task.id;

    const got = await request(app).get(`/api/tasks/${id}`).set(auth);
    assert.equal(got.body.task.title, 'Write report');

    const done = await request(app).patch(`/api/tasks/${id}`).set(auth).send({ status: 'done' });
    assert.equal(done.status, 200);
    assert.ok(done.body.task.completedAt, 'completedAt is set when status becomes done');

    const reopened = await request(app).patch(`/api/tasks/${id}`).set(auth).send({ status: 'todo' });
    assert.equal(reopened.body.task.completedAt, null);

    assert.equal((await request(app).delete(`/api/tasks/${id}`).set(auth)).status, 204);
    assert.equal((await request(app).get(`/api/tasks/${id}`).set(auth)).status, 404);
  });

  test('validation rejects bad enum values and unknown ids', async () => {
    const { token } = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const bad = await request(app).post('/api/tasks').set(auth).send({ title: 'x', priority: 'super' });
    assert.equal(bad.status, 400);
    assert.equal((await request(app).get('/api/tasks/not-an-id').set(auth)).status, 400);
  });

  test("users cannot see or modify each other's tasks", async () => {
    const alice = await registerUser();
    const bob = await registerUser();
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ title: 'Alice private' });
    const id = res.body.task.id;
    const asBob = { Authorization: `Bearer ${bob.token}` };

    assert.equal((await request(app).get(`/api/tasks/${id}`).set(asBob)).status, 404);
    assert.equal((await request(app).patch(`/api/tasks/${id}`).set(asBob).send({ title: 'pwn' })).status, 404);
    assert.equal((await request(app).delete(`/api/tasks/${id}`).set(asBob)).status, 404);
    const list = await request(app).get('/api/tasks').set(asBob);
    assert.equal(list.body.tasks.length, 0);
  });

  test('search, filter, sort and stats', async () => {
    const { token } = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const seed = [
      { title: 'Pay rent', priority: 'urgent', category: 'finance', dueDate: '2020-01-01' },
      { title: 'Read book', priority: 'low', category: 'personal' },
      { title: 'Fix login bug', priority: 'high', category: 'work', dueDate: '2031-05-01', status: 'done' },
      { title: 'Plan sprint', priority: 'medium', category: 'work', dueDate: '2031-01-01' },
    ];
    for (const t of seed) await request(app).post('/api/tasks').set(auth).send(t);

    const search = await request(app).get('/api/tasks?search=BUG').set(auth);
    assert.deepEqual(search.body.tasks.map((t) => t.title), ['Fix login bug']);

    const work = await request(app).get('/api/tasks?category=work&status=todo').set(auth);
    assert.deepEqual(work.body.tasks.map((t) => t.title), ['Plan sprint']);

    const byPriority = await request(app).get('/api/tasks?sortBy=priority&order=desc').set(auth);
    assert.deepEqual(byPriority.body.tasks.map((t) => t.priority), ['urgent', 'high', 'medium', 'low']);

    const byDue = await request(app).get('/api/tasks?sortBy=dueDate&order=asc').set(auth);
    assert.equal(byDue.body.tasks.at(-1).title, 'Read book', 'tasks without a due date sort last');

    const overdue = await request(app).get('/api/tasks?overdue=true').set(auth);
    assert.deepEqual(overdue.body.tasks.map((t) => t.title), ['Pay rent']);

    const { stats } = (await request(app).get('/api/tasks/stats').set(auth)).body;
    assert.equal(stats.total, 4);
    assert.equal(stats.byStatus.done, 1);
    assert.equal(stats.overdue, 1);
    assert.equal(stats.completionRate, 25);
  });
});

describe('ai (mock provider)', () => {
  test('describe, breakdown and suggestions return the documented shapes', async () => {
    const { token } = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };

    const d = await request(app).post('/api/ai/describe').set(auth).send({ title: 'Fix checkout bug' });
    assert.equal(d.status, 200);
    assert.equal(d.body.provider, 'mock');
    assert.ok(d.body.result.description.length > 0);
    assert.equal(d.body.result.suggestedCategory, 'work');

    const b = await request(app).post('/api/ai/breakdown').set(auth).send({ title: 'Study for exam' });
    assert.ok(b.body.result.subtasks.length >= 3);

    const empty = await request(app).post('/api/ai/suggestions').set(auth);
    assert.equal(empty.body.result.suggestions.length, 0);

    await request(app).post('/api/tasks').set(auth).send({ title: 'Pay bill', priority: 'urgent' });
    const s = await request(app).post('/api/ai/suggestions').set(auth);
    assert.equal(s.body.result.suggestions.length, 1);
    assert.ok(s.body.result.suggestions[0].taskId);
  });

  test('AI input is validated', async () => {
    const { token } = await registerUser();
    const res = await request(app)
      .post('/api/ai/describe')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'x' });
    assert.equal(res.status, 400);
  });
});
