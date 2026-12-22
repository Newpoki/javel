import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';

import { renderSVG } from 'uqr';
import type { Plugin } from 'vite';
import { z } from 'zod';

/** Page of the development server showing the QR code; a code follows it in the phone's link. */
const PAGE = '/__phone';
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
  /** Address of the hub on the local network; `undefined` when it only listens to this computer. */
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

function sendPage(response: ServerResponse, status: number, body: string): void {
  response
    .writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    .end(
      `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width">` +
        `<title>Javel on a phone</title>` +
        `<body style="font-family:system-ui;max-width:24rem;margin:3rem auto;padding:0 1rem;text-align:center">` +
        `${body}</body></html>`,
    );
}

function redirect(response: ServerResponse, location: string, cookie?: string): void {
  response
    .writeHead(302, {
      location,
      'cache-control': 'no-store',
      ...(cookie === undefined ? {} : { 'set-cookie': cookie }),
    })
    .end();
}

/** Handles the requests to {@link PAGE}; tells whether the request was one. */
export function createPhoneSessionHandler({ api, networkUrl }: PhoneSessionOptions) {
  const handovers = new Map<string, Handover>();

  /** Shows the admin signed in on this computer a QR code taking their session to a phone. */
  async function showCode(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (!isFromThisComputer(request)) {
      sendPage(response, 403, 'Open this page on the computer running the apps.');
      return;
    }
    const cookie = sessionCookieOf(request);
    const answer =
      cookie === undefined
        ? undefined
        : await fetch(`${api}/api/auth/get-session`, {
            headers: { cookie: `${SESSION_COOKIE}=${cookie}` },
          });
    if (answer?.ok === false) {
      throw new Error(`The API answered ${String(answer.status)}`);
    }
    const session = answer === undefined ? null : sessionSchema.parse(await answer.json());
    if (cookie === undefined || session === null) {
      redirect(response, `/login?redirect=${encodeURIComponent(PAGE)}`);
      return;
    }
    if (!session.user.isAdmin) {
      sendPage(response, 403, 'Only the accounts of ADMIN_EMAILS can be opened on a phone.');
      return;
    }
    const hub = networkUrl();
    if (hub === undefined) {
      sendPage(response, 503, 'Run <code>pnpm dev --host</code> for phones to reach the apps.');
      return;
    }

    // One code at a time: showing a new one cancels the previous.
    handovers.clear();
    const code = randomBytes(32).toString('base64url');
    handovers.set(code, {
      cookie,
      sessionExpiresAt: session.session.expiresAt,
      codeExpiresAt: Date.now() + CODE_LIFETIME,
    });
    sendPage(
      response,
      200,
      `<h1>Scan with your phone</h1>${renderSVG(new URL(`${PAGE}/${code}`, hub).href)}` +
        `<p>On the same Wi-Fi. It works once, within a minute: reload the page for another.</p>`,
    );
  }

  /** Signs the phone in with the session its code stands for. */
  function useCode(code: string, response: ServerResponse): void {
    const handover = handovers.get(code);
    handovers.delete(code);
    if (handover === undefined || handover.codeExpiresAt < Date.now()) {
      sendPage(response, 410, 'This code has expired: reload the page on the computer.');
      return;
    }
    redirect(
      response,
      '/',
      `${SESSION_COOKIE}=${handover.cookie}; Path=/; HttpOnly; SameSite=Lax; ` +
        `Expires=${handover.sessionExpiresAt.toUTCString()}`,
    );
  }

  return async (request: IncomingMessage, response: ServerResponse): Promise<boolean> => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    if (request.method !== 'GET' || (pathname !== PAGE && !pathname.startsWith(`${PAGE}/`))) {
      return false;
    }
    if (pathname === PAGE) {
      await showCode(request, response);
    } else {
      useCode(pathname.slice(PAGE.length + 1), response);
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
 * Opens the session of the admin signed in on this computer on their phone, where Google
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
