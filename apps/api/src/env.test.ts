import { parseEnv } from './env.ts';

describe('parseEnv', () => {
  it('applies development defaults', () => {
    expect(parseEnv({})).toEqual({
      NODE_ENV: 'development',
      HOST: 'localhost',
      PORT: 3000,
      WEB_ORIGIN: 'http://localhost:4200',
    });
  });

  it('rejects invalid values with a readable message', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow(/Invalid environment variables/);
  });
});
