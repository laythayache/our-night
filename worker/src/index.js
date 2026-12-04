import { DurableObject } from 'cloudflare:workers';
// Personal content lives outside the public repo; see content.example.js.
import { CONTENT } from './content.js';

/*
  The relay for our-night: one room, two people. Each phone holds a WebSocket to the same
  Durable Object, which stores the shared state and passes every change to both phones.
  A connection without the right room key is refused (the key lives only in the link Layth sends).
*/

const ROLES = ['layth', 'yara'];
const MAX_MESSAGE_CHARS = 512 * 1024;
const MAX_KEY_CHARS = 64;

function denied(reason) {
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  server.accept();
  server.send(JSON.stringify({ t: 'denied', reason }));
  server.close(4001, reason);
  return new Response(null, { status: 101, webSocket: client });
}

async function sameSecret(given, expected) {
  const enc = new TextEncoder();
  const a = enc.encode(given);
  const b = enc.encode(expected);
  if (a.byteLength !== b.byteLength) return false;
  return crypto.subtle.timingSafeEqual(a, b);
}

export class NightRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Keepalive pings are answered without waking the object.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  present(except) {
    return ROLES.filter((r) =>
      this.ctx.getWebSockets(r).some((ws) => ws !== except && ws.readyState === WebSocket.OPEN),
    );
  }

  broadcast(msg, except) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || ws.readyState !== WebSocket.OPEN) continue;
      try {
        ws.send(data);
      } catch (err) {
        console.error('Could not send to a phone:', err);
      }
    }
  }

  async fetch(request) {
    const role = new URL(request.url).searchParams.get('role');
    if (!ROLES.includes(role)) return new Response('Unknown role', { status: 400 });

    // The same person reconnecting (phone woke up) replaces their stale socket.
    for (const old of this.ctx.getWebSockets(role)) {
      try {
        old.close(4000, 'replaced by a newer connection');
      } catch (err) {
        console.error('Could not close a stale socket:', err);
      }
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [role]);

    const state = Object.fromEntries(await this.ctx.storage.list());
    server.send(JSON.stringify({ t: 'hello', state, present: this.present(), content: CONTENT }));
    this.broadcast({ t: 'presence', present: this.present() }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string') return;
    if (message.length > MAX_MESSAGE_CHARS) {
      console.error(`Dropped a ${message.length}-char message: over the limit`);
      return;
    }
    let msg;
    try {
      msg = JSON.parse(message);
    } catch (err) {
      console.error('Unreadable message:', err);
      return;
    }
    const [role] = this.ctx.getTags(ws);

    if (msg.t === 'set' && typeof msg.k === 'string' && msg.k.length > 0 && msg.k.length <= MAX_KEY_CHARS) {
      const value = msg.v === undefined ? null : msg.v;
      if (value === null) await this.ctx.storage.delete(msg.k);
      else await this.ctx.storage.put(msg.k, value);
      // Sent to both phones, sender included, so simultaneous writes converge on the same value.
      this.broadcast({ t: 'set', k: msg.k, v: value });
    } else if (msg.t === 'ev' && typeof msg.k === 'string' && msg.k.length <= MAX_KEY_CHARS) {
      this.broadcast({ t: 'ev', k: msg.k, v: msg.v === undefined ? null : msg.v, from: role }, ws);
    } else if (msg.t === 'reset') {
      await this.ctx.storage.deleteAll();
      this.broadcast({ t: 'reset' }, ws);
    } else {
      console.error('Unknown message type from', role, msg.t);
    }
  }

  async webSocketClose(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch (err) {
      // Already closed by the runtime; nothing left to do for this socket.
      console.error('Socket was already closed:', err.message);
    }
    this.broadcast({ t: 'presence', present: this.present(ws) }, ws);
  }

  async webSocketError(ws, error) {
    console.error('Socket error:', error);
    this.broadcast({ t: 'presence', present: this.present(ws) }, ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/room') return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });

    const role = url.searchParams.get('role');
    const key = url.searchParams.get('k');
    // Fails closed: no configured key, no key given, or a wrong one all mean no entry.
    if (typeof env.ROOM_KEY !== 'string' || env.ROOM_KEY.length < 16) return denied('room not configured');
    if (!ROLES.includes(role)) return denied('unknown person');
    if (!key || !(await sameSecret(key, env.ROOM_KEY))) return denied('wrong key');

    const stub = env.NIGHT_ROOM.get(env.NIGHT_ROOM.idFromName('our-night'));
    return stub.fetch(request);
  },
};
