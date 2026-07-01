const request = require('supertest');
const { sequelize } = require('../src/models');
const app = require('../src/app');

let userAToken;
let userBToken;
let adminToken;

const register = (overrides) =>
  request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Test User', email: 'x@example.com', password: 'Password123', ...overrides });

beforeAll(async () => {
  await sequelize.sync({ force: true });

  const { User } = require('../src/models');

  const userA = await register({ name: 'User A', email: 'usera@example.com' });
  userAToken = userA.body.data.accessToken;

  const userB = await register({ name: 'User B', email: 'userb@example.com' });
  userBToken = userB.body.data.accessToken;

  // Promote a third registered user to admin directly (mirrors how the
  // README says to create an admin — self-registration can't grant it).
  await register({ name: 'Admin', email: 'admin@example.com' });
  const adminUser = await User.findOne({ where: { email: 'admin@example.com' } });
  adminUser.role = 'admin';
  await adminUser.save();

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@example.com', password: 'Password123' });
  adminToken = adminLogin.body.data.accessToken;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Task CRUD + ownership scoping', () => {
  let taskId;

  it('rejects unauthenticated task creation with 401', async () => {
    const res = await request(app).post('/api/v1/tasks').send({ title: 'No auth' });
    expect(res.status).toBe(401);
  });

  it('creates a task owned by the caller', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Write tests', description: 'Cover auth + tasks' });

    expect(res.status).toBe(201);
    expect(res.body.data.task.title).toBe('Write tests');
    expect(res.body.data.task.status).toBe('pending');
    taskId = res.body.data.task.id;
  });

  it('rejects task creation with a missing title (422)', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ description: 'no title' });
    expect(res.status).toBe(422);
  });

  it("does not let user B see user A's task in the list", async () => {
    const res = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toHaveLength(0);
  });

  it("lets user A see their own task in the list", async () => {
    const res = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toHaveLength(1);
    expect(res.body.data.pagination.total).toBe(1);
  });

  it("returns 404 (not 403) when user B fetches user A's task by id", async () => {
    const res = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(404);
  });

  it("prevents user B from updating user A's task", async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ status: 'completed' });

    expect(res.status).toBe(404);
  });

  it("prevents user B from deleting user A's task", async () => {
    const res = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(404);
  });

  it('lets the owner update their own task', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ status: 'in_progress' });

    expect(res.status).toBe(200);
    expect(res.body.data.task.status).toBe('in_progress');
  });

  it('lets an admin see every task, including other users’', async () => {
    const res = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tasks.length).toBeGreaterThanOrEqual(1);
  });

  it("lets an admin fetch another user's task by id directly", async () => {
    const res = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.task.id).toBe(taskId);
  });

  it('lets the owner delete their own task', async () => {
    const res = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(200);

    const followUp = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(followUp.status).toBe(404);
  });
});

describe('Admin-only routes', () => {
  it('blocks a regular user from /admin/users with 403', async () => {
    const res = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(403);
  });

  it('allows an admin to list all users', async () => {
    const res = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.users)).toBe(true);
    expect(res.body.data.users.every((u) => u.password === undefined)).toBe(true);
  });

  it('allows an admin to list all tasks', async () => {
    const res = await request(app)
      .get('/api/v1/admin/tasks')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.tasks)).toBe(true);
  });
});
