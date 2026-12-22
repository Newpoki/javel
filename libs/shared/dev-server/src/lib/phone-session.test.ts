import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

import { createPhoneSessionHandler } from './phone-session.ts';

vi.mock('uqr', () => ({ renderSVG: (link: string) => `<svg>${link}</svg>` }));

const COOKIE = 'better-auth.session_token=token.signature%3D';
const session = (isAdmin: boolean) => ({
  user: { isAdmin },
  session: { expiresAt: '2099-01-01T00:00:00.000Z' },
});

let networkUrl: string | undefined;
let handle: ReturnType<typeof createPhoneSessionHandler>;

async function get(url: string, { from = '127.0.0.1', cookie = '' } = {}) {
  const socket = new Socket();
  Object.defineProperty(socket, 'remoteAddress', { value: from });
  const request = new IncomingMessage(socket);
  Object.assign(request, { method: 'GET', url, headers: { cookie } });
  const response = new ServerResponse(request);
  const writeHead = vi.spyOn(response, 'writeHead');
  const end = vi.spyOn(response, 'end');
  const handled = await handle(request, response);
  return {
    handled,
    status: response.statusCode,
    headers: writeHead.mock.calls[0]?.[1] as unknown,
    body: String(end.mock.calls[0]?.[0]),
  };
}

const showCode = async () => {
  const answer = await get('/__phone', { cookie: `theme=dark; ${COOKIE}` });
  return /<svg>http:\/\/192\.168\.1\.20:4203(?<path>[^<]+)<\/svg>/u.exec(answer.body)?.groups?.[
    'path'
  ];
};

beforeEach(() => {
  networkUrl = 'http://192.168.1.20:4203/';
  handle = createPhoneSessionHandler({ api: 'http://api', networkUrl: () => networkUrl });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(session(true))),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('phone session', () => {
  it('leaves the other pages to the app', async () => {
    expect((await get('/__phones')).handled).toBe(false);
  });

  it('takes the session of the admin to the phone, once', async () => {
    const path = (await showCode()) ?? '';

    expect(fetch).toHaveBeenCalledWith('http://api/api/auth/get-session', {
      headers: { cookie: COOKIE },
    });
    const phone = await get(path, { from: '192.168.1.30' });
    expect(phone.status).toBe(302);
    expect(phone.headers).toMatchObject({
      location: '/',
      'set-cookie': `${COOKIE}; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 2099 00:00:00 GMT`,
    });
    expect((await get(path, { from: '192.168.1.30' })).status).toBe(410);
  });

  it('refuses a code after a minute', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const path = (await showCode()) ?? '';
    vi.setSystemTime(Date.now() + 61_000);

    expect((await get(path)).status).toBe(410);
  });

  it('refuses the users who are not admins', async () => {
    vi.stubGlobal('fetch', async () => Response.json(session(false)));

    const page = await get('/__phone', { cookie: COOKIE });

    expect(page.status).toBe(403);
    expect(page.body).not.toContain('<svg>');
  });

  it('refuses to answer without a valid session', async () => {
    expect((await get('/__phone')).status).toBe(403);

    vi.stubGlobal('fetch', async () => Response.json(null));
    expect((await get('/__phone', { cookie: COOKIE })).status).toBe(403);
  });

  it('only gives codes to the computer itself', async () => {
    const answer = await get('/__phone', { from: '192.168.1.30', cookie: COOKIE });

    expect(answer.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('gives no code while phones cannot reach the app', async () => {
    networkUrl = undefined;

    const answer = await get('/__phone', { cookie: COOKIE });

    expect(answer.status).toBe(200);
    expect(answer.body).toBe('{"qrCode":null}');
  });
});
