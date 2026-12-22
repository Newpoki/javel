import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';

import { renderSVG } from 'uqr';
import type { Plugin } from 'vite';
import { z } from 'zod';

/** Where the settings page of an app asks for a QR code. */
const QR_CODE_PATH = '/__phone';
/** Start of the link of a QR code, followed by its code. */
const LINK_PATH = `${QR_CODE_PATH}/`;
const SESSION_COOKIE = 'better-auth.session_token';
/** Time to scan a QR code, in milliseconds. */
const CODE_LIFETIME = 60_000;

const sessionSchema = z
  .object({
    user: z.object({ isAdmin: z.boolean() }),
    session: z.object({ expiresAt: z.coerce.date() }),
  })
  .nullable();

type Handover = { cookie: string; sessionExpiresAt: Date; codeExpiresAt: number };

export type PhoneSessionOptions = {
  /** Origin of the API, which tells who is signed in. */
  api: string;
  /** Address of the app on the local network; `undefined` when it only listens to this computer. */
  networkUrl: () => string | undefined;
};

function sessionCookieOf(request: IncomingMessage): string | undefined {
  const prefix = `${SESSION_COOKIE}=`;
  return request.headers.cookie
    ?.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
}

function isFromThisComputer(request: IncomingMessage): boolean {
  const address = request.socket.remoteAddress?.replace('::ffff:', '');
  return address === '::1' || address?.startsWith('127.') === true;
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response
    .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    .end(JSON.stringify(body));
}

/** Handles the requests of the settings page and of the phones; tells whether it was one. */
export function createPhoneSessionHandler({ api, networkUrl }: PhoneSessionOptions) {
  const handovers = new Map<string, Handover>();

  /**
   * Answers the admin signed in on this computer with a QR code taking their session to a
   * phone, `null` when phones cannot reach the app. Anyone else is refused.
   */
  async function sendQrCode(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const cookie = sessionCookieOf(request);
    if (cookie === undefined || !isFromThisComputer(request)) {
      sendJson(response, 403, {});
      return;
    }
    const answer = await fetch(`${api}/api/auth/get-session`, {
      headers: { cookie: `${SESSION_COOKIE}=${cookie}` },
    });
    if (!answer.ok) {
      sendJson(response, 502, {});
      return;
    }
    const session = sessionSchema.parse(await answer.json());
    if (session?.user.isAdmin !== true) {
      sendJson(response, 403, {});
      return;
    }
    const app = networkUrl();
    if (app === undefined) {
      sendJson(response, 200, { qrCode: null });
      return;
    }

    for (const [code, { codeExpiresAt }] of handovers) {
      if (codeExpiresAt < Date.now()) {
        handovers.delete(code);
      }
    }
    const code = randomBytes(16).toString('base64url');
    handovers.set(code, {
      cookie,
      sessionExpiresAt: session.session.expiresAt,
      codeExpiresAt: Date.now() + CODE_LIFETIME,
    });
    sendJson(response, 200, {
      qrCode: renderSVG(new URL(`${LINK_PATH}${code}`, app).href, { border: 2 }),
    });
  }

  /** Signs the phone in with the session its code stands for. */
  function useCode(code: string, response: ServerResponse): void {
    const handover = handovers.get(code);
    handovers.delete(code);
    if (handover === undefined || handover.codeExpiresAt < Date.now()) {
      response
        .writeHead(410, {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'no-store',
        })
        .end('This code has expired: scan the one now shown by the settings on the computer.');
      return;
    }
    response
      .writeHead(302, {
        location: '/',
        'cache-control': 'no-store',
        'set-cookie':
          `${SESSION_COOKIE}=${handover.cookie}; Path=/; HttpOnly; SameSite=Lax; ` +
          `Expires=${handover.sessionExpiresAt.toUTCString()}`,
      })
      .end();
  }

  return async (request: IncomingMessage, response: ServerResponse): Promise<boolean> => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    if (
      request.method !== 'GET' ||
      (pathname !== QR_CODE_PATH && !pathname.startsWith(LINK_PATH))
    ) {
      return false;
    }
    if (pathname === QR_CODE_PATH) {
      await sendQrCode(request, response);
    } else {
      useCode(pathname.slice(LINK_PATH.length), response);
    }
    return true;
  };
}

/** The address phones can reach among `urls`: Wi-Fi and Ethernet (`en*`) before VPNs and others. */
function preferredUrl(urls: readonly string[]): string | undefined {
  const interfaces = networkInterfaces();
  const local = Object.keys(interfaces)
    .filter((name) => name.startsWith('en'))
    .flatMap((name) => interfaces[name] ?? [])
    .map(({ address }) => address);
  return urls.find((url) => local.includes(new URL(url).hostname)) ?? urls[0];
}

/**
 * Lets the settings page open the session of the admin signed in on this computer on a phone, where Google
 * sign-in is impossible: it refuses to call back a local address. Only the development server
 * has it, never a build.
 */
export function phoneSession({ api }: Pick<PhoneSessionOptions, 'api'>): Plugin {
  return {
    name: 'javel:phone-session',
    apply: 'serve',
    configureServer(server) {
      const handle = createPhoneSessionHandler({
        api,
        networkUrl: () => preferredUrl(server.resolvedUrls?.network ?? []),
      });
      const respond = async (
        request: IncomingMessage,
        response: ServerResponse,
        next: (error?: unknown) => void,
      ) => {
        try {
          if (!(await handle(request, response))) {
            next();
          }
        } catch (error) {
          next(error);
        }
      };
      server.middlewares.use((request, response, next) => {
        void respond(request, response, next);
      });
    },
  };
}
