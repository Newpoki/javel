import { buildApp } from './app.ts';
import { createTestDependencies } from './test-env.ts';

describe('API', () => {
  it('reports its health', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('allows the web application origin with credentials', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'http://localhost:4200' },
    });

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:4200');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    await app.close();
  });

  it('allows every web application origin', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'http://localhost:4203' },
    });
    const other = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'https://evil.example' },
    });

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:4203');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
    await app.close();
  });

  it('serves the auth endpoints', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({ method: 'GET', url: '/api/auth/get-session' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toBeNull();
    await app.close();
  });

  it('serves the grocery lists of the signed-in user', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({ method: 'GET', url: '/api/grocery-lists' });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ code: 'AUTH_REQUIRED' });
    await app.close();
  });

  it('serves Tidy to signed-in users', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({ method: 'GET', url: '/api/tidy/rooms' });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ code: 'AUTH_REQUIRED' });
    await app.close();
  });

  it('serves the accounts to signed-in users', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({
      method: 'GET',
      url: '/api/accountant/accounts?today=2026-12-20',
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ code: 'AUTH_REQUIRED' });
    await app.close();
  });

  it('needs a session to export an account to Google Sheets', async () => {
    const app = await buildApp(createTestDependencies());

    const response = await app.inject({
      method: 'POST',
      url: '/api/accountant/accounts/current/export',
      payload: {},
    });

    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it('serves the portfolio to everyone, and its admin routes to the owner', async () => {
    const app = await buildApp(createTestDependencies());

    const projects = await app.inject({ method: 'GET', url: '/api/portfolio/projects' });
    const admin = await app.inject({ method: 'GET', url: '/api/portfolio/admin/projects' });

    expect(projects.json()).toEqual([]);
    expect(admin.statusCode).toBe(401);
    await app.close();
  });
});
