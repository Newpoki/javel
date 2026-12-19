import { parseEnv, webOrigins } from './env.ts';
import { TEST_ENV_VARIABLES } from './test-env.ts';

describe('parseEnv', () => {
  it('applies development defaults to optional variables', () => {
    const { NODE_ENV: _nodeEnv, ...required } = TEST_ENV_VARIABLES;

    expect(parseEnv(required)).toMatchObject({
      NODE_ENV: 'development',
      HOST: 'localhost',
      PORT: 3000,
      WEB_ORIGIN_HUB: 'http://localhost:4200',
      WEB_ORIGIN_GROCERIES: 'http://localhost:4201',
      WEB_ORIGIN_PORTFOLIO: 'http://localhost:4202',
      WEB_ORIGIN_ACCOUNTANT: 'http://localhost:4203',
      WEB_ORIGIN_TIDY: 'http://localhost:4204',
      ADMIN_EMAILS: [],
      UPLOADS_DIR: 'uploads',
      BETTER_AUTH_URL: 'http://localhost:4200',
    });
    expect(parseEnv(required).AUTH_COOKIE_DOMAIN).toBeUndefined();
  });

  it('reads the production setup of the applications on subdomains', () => {
    expect(
      parseEnv({
        ...TEST_ENV_VARIABLES,
        WEB_ORIGIN_HUB: 'https://example.com',
        WEB_ORIGIN_GROCERIES: 'https://groceries.example.com/',
        AUTH_COOKIE_DOMAIN: '.example.com',
        ADMIN_EMAILS: 'ada@example.com,',
      }),
    ).toMatchObject({
      WEB_ORIGIN_HUB: 'https://example.com',
      WEB_ORIGIN_GROCERIES: 'https://groceries.example.com',
      AUTH_COOKIE_DOMAIN: '.example.com',
      ADMIN_EMAILS: ['ada@example.com'],
    });
  });

  it('treats an empty cookie domain as unset', () => {
    expect(parseEnv({ ...TEST_ENV_VARIABLES, AUTH_COOKIE_DOMAIN: '' }).AUTH_COOKIE_DOMAIN).toBe(
      undefined,
    );
  });

  it('rejects an origin that is not a URL', () => {
    expect(() => parseEnv({ ...TEST_ENV_VARIABLES, WEB_ORIGIN_PORTFOLIO: 'example.com' })).toThrow(
      /WEB_ORIGIN_PORTFOLIO/,
    );
  });

  it('lists the origin of every web application', () => {
    expect(
      webOrigins(
        parseEnv({
          ...TEST_ENV_VARIABLES,
          WEB_ORIGIN_ACCOUNTANT: 'https://accountant.example.com',
        }),
      ),
    ).toEqual([
      'http://localhost:4200',
      'http://localhost:4201',
      'http://localhost:4202',
      'https://accountant.example.com',
      'http://localhost:4204',
    ]);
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
