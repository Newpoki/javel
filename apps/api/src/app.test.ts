import { buildApp } from './app.ts';
import { parseEnv } from './env.ts';

describe('API', () => {
  it('reports its health', async () => {
    const app = await buildApp(parseEnv({ NODE_ENV: 'test' }));

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('allows the web application origin with credentials', async () => {
    const app = await buildApp(parseEnv({ NODE_ENV: 'test', WEB_ORIGIN: 'http://localhost:4200' }));

    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'http://localhost:4200' },
    });

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:4200');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    await app.close();
  });
});
