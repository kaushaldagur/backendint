const request = require('supertest');
const { sequelize } = require('../src/models');
const app = require('../src/app');

beforeAll(async () => {
  await sequelize.sync({ force: true });
});

afterAll(async () => {
  await sequelize.close();
});

describe('POST /api/v1/auth/register', () => {
  it('creates a user-role account and returns tokens', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'testuser@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).toEqual(expect.any(String));
  });

  it('cannot be used to grant admin role via the request body', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Wannabe Admin',
      email: 'wannabe@example.com',
      password: 'Password123',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User Again',
      email: 'testuser@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects a weak password with 422 and field details', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Weak Password',
      email: 'weak@example.com',
      password: 'short',
    });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.details.some((d) => d.field === 'password')).toBe(true);
  });

  it('rejects an invalid email with 422', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Bad Email',
      email: 'not-an-email',
      password: 'Password123',
    });

    expect(res.status).toBe(422);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'testuser@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
  });

  it('rejects an unknown email with 401', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(401);
  });

  it('rejects a wrong password with 401', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'testuser@example.com',
      password: 'WrongPassword1',
    });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/auth/me', () => {
  it('rejects requests with no token with 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns the caller profile for a valid token', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'testuser@example.com',
      password: 'Password123',
    });
    const token = login.body.data.accessToken;

    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('testuser@example.com');
  });

  it('rejects a malformed/garbage token with 401', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/v1/auth/refresh', () => {
  it('exchanges a valid refresh token for a new access token', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'testuser@example.com',
      password: 'Password123',
    });
    const { refreshToken } = login.body.data;

    const res = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
  });

  it('rejects an invalid refresh token with 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'garbage' });
    expect(res.status).toBe(401);
  });
});
