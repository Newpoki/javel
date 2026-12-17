import { parseEnv } from './env.ts';
import { TEST_ENV_VARIABLES } from './test-env.ts';

describe('parseEnv', () => {
  it('applies development defaults to optional variables', () => {
    const { NODE_ENV: _nodeEnv, ...required } = TEST_ENV_VARIABLES;

    expect(parseEnv(required)).toMatchObject({
      NODE_ENV: 'development',
      HOST: 'localhost',
      PORT: 3000,
      WEB_ORIGIN: 'http://localhost:4200',
      BETTER_AUTH_URL: 'http://localhost:4200',
    });
  });

  it('rejects invalid values with a readable message', () => {
    expect(() => parseEnv({ ...TEST_ENV_VARIABLES, PORT: 'abc' })).toThrow(
      /Invalid environment variables/,
    );
  });

  it('requires a long enough auth secret', () => {
    expect(() => parseEnv({ ...TEST_ENV_VARIABLES, BETTER_AUTH_SECRET: 'short' })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });
});
