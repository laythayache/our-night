'use strict';

/*
  The shared room. Both phones hold the same `state` (key -> JSON value) and see each other's
  presence. Two transports:
    - the Cloudflare relay (real use): ?k=<room key> in the link, remembered afterwards;
    - BroadcastChannel (?local=1): two tabs of one browser, for testing without a server.
  Testing shortcut: ?as=layth or ?as=yara picks the role without the "who are you" screen.
*/

const RELAY_URL = 'wss://our-night-relay.laythayache5.workers.dev/room';
const ROLES = ['layth', 'yara'];
const ROLE_NAMES = { layth: 'Layth', yara: 'Yara' };
const ROOM_STORE = 'our-night-v2';

class Room {
  constructor() {
    this.state = {};
    this.present = new Set();
    this.connected = false;
    this.fatal = null; // 'nokey' | 'denied' — the room refuses to run, and says why
    this.me = null;
    this.key = null;
    this.local = false;
    this._watchers = new Map();
    this._events = new Map();
    this._status = new Set();
    this._queue = new Map();
    this._retry = 0;
    this.content = null; // personal content, sent by the relay only after the key is accepted
    this._contentFns = new Set();
  }

  /** fn(content) once the relay has sent the night's personal content. */
  onContent(fn) {
    this._contentFns.add(fn);
    if (this.content !== null) fn(this.content);
  }

  get other() {
    return this.me === 'layth' ? 'yara' : 'layth';
  }

  name(role) {
    return ROLE_NAMES[role];
  }

  bothHere() {
    return this.connected && this.present.has('layth') && this.present.has('yara');
  }

  get(k) {
    return this.state[k];
  }

  /** Write a shared value. Applied here at once, then on the other phone. `null` deletes. */
  set(k, v) {
    this._apply(k, v);
    this._post({ t: 'set', k, v });
  }

  /** fn(value) whenever key k changes, from either phone. Returns an unsubscribe function. */
  watch(k, fn) {
    if (!this._watchers.has(k)) this._watchers.set(k, new Set());
    this._watchers.get(k).add(fn);
    return () => this._watchers.get(k).delete(fn);
  }

  /** A one-off event for the other phone only (not stored): hearts, live strokes. */
  send(type, data) {
    this._post({ t: 'ev', k: type, v: data === undefined ? null : data });
  }

  on(type, fn) {
    if (!this._events.has(type)) this._events.set(type, new Set());
    this._events.get(type).add(fn);
    return () => this._events.get(type).delete(fn);
  }

  /** fn() whenever connection or presence changes. */
  onStatus(fn) {
    this._status.add(fn);
    return () => this._status.delete(fn);
  }

  /** Wipe the whole shared night, for both phones. */
  reset() {
    this._post({ t: 'reset' });
    this._resetLocal();
  }

  /* ---------- internals ---------- */

  _apply(k, v) {
    const before = this.state[k];
    if (JSON.stringify(before) === JSON.stringify(v === null ? undefined : v)) return;
    if (v === null || v === undefined) delete this.state[k];
    else this.state[k] = v;
    const fns = this._watchers.get(k);
    if (fns) for (const fn of [...fns]) fn(this.state[k]);
  }

  _replaceState(next) {
    for (const k of Object.keys(this.state)) if (!(k in next)) this._apply(k, null);
    for (const [k, v] of Object.entries(next)) this._apply(k, v);
  }

  _resetLocal() {
    for (const k of Object.keys(this.state)) this._apply(k, null);
  }

  _emitStatus() {
    for (const fn of [...this._status]) fn();
  }

  _receive(msg) {
    switch (msg.t) {
      case 'hello':
        this.connected = true;
        this._retry = 0;
        if (msg.content && typeof msg.content === 'object' && this.content === null) {
          this.content = msg.content;
          for (const fn of [...this._contentFns]) fn(this.content);
        }
        this.present = new Set(msg.present);
        this._replaceState(msg.state || {});
        // Moves made while offline go out after the server's snapshot, so they win.
        for (const [k, v] of this._queue) this._post({ t: 'set', k, v });
        this._queue.clear();
        this._emitStatus();
        break;
      case 'presence':
        this.present = new Set(msg.present);
        this._emitStatus();
        break;
      case 'set':
        this._apply(msg.k, msg.v);
        break;
      case 'ev': {
        const fns = this._events.get(msg.k);
        if (fns) for (const fn of [...fns]) fn(msg.v);
        break;
      }
      case 'reset':
        // Games remember which rounds they already revealed; a wiped room restarts those round
        // numbers, so a clean reload is the only way to forget all of it at once.
        this._resetLocal();
        location.reload();
        break;
      case 'denied':
        this.fatal = 'denied';
        this._emitStatus();
        break;
      default:
        console.error('Unknown message from the room:', msg);
    }
  }

  _post(msg) {
    if (this.local) {
      this._bc.postMessage({ ...msg, from: this.me });
      return;
    }
    if (this._ws && this._ws.readyState === WebSocket.OPEN && this.connected) {
      this._ws.send(JSON.stringify(msg));
    } else if (msg.t === 'set') {
      this._queue.set(msg.k, msg.v);
    }
  }

  /* ---------- relay transport ---------- */

  _connectRelay() {
    const url = `${this.relayUrl}?role=${this.me}&k=${encodeURIComponent(this.key)}`;
    const ws = new WebSocket(url);
    this._ws = ws;
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch (err) {
        console.error('Unreadable message from the room:', e.data, err);
        return;
      }
      this._receive(msg);
    };
    ws.onerror = (e) => console.error('Room connection error', e);
    ws.onclose = () => {
      if (this._ws !== ws) return;
      this.connected = false;
      this.present = new Set();
      this._emitStatus();
      if (this.fatal) return;
      const wait = Math.min(5000, 400 * 2 ** this._retry);
      this._retry += 1;
      clearTimeout(this._retryTimer);
      this._retryTimer = setTimeout(() => this._connectRelay(), wait);
    };
  }

  _keepAlive() {
    setInterval(() => {
      if (this._ws && this._ws.readyState === WebSocket.OPEN) this._ws.send('ping');
    }, 25000);
    // Phones kill sockets in the background; come straight back when the page is visible again.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || this.local || this.fatal) return;
      if (!this._ws || this._ws.readyState === WebSocket.CLOSED || this._ws.readyState === WebSocket.CLOSING) {
        this._retry = 0;
        clearTimeout(this._retryTimer);
        this._connectRelay();
      }
    });
  }

  /* ---------- local test transport ---------- */

  _connectLocal() {
    this._bc = new BroadcastChannel('our-night-local');
    const seen = new Map();
    const refreshPresence = () => {
      const now = Date.now();
      const present = new Set([this.me]);
      for (const [role, at] of seen) if (now - at < 3000) present.add(role);
      const changed = [...present].sort().join() !== [...this.present].sort().join();
      this.present = present;
      if (changed) this._emitStatus();
    };
    this._bc.onmessage = (e) => {
      const msg = e.data;
      if (msg.from === this.me) return;
      seen.set(msg.from, Date.now());
      if (msg.t === 'here') {
        refreshPresence();
      } else if (msg.t === 'join') {
        this._bc.postMessage({ t: 'snapshot', state: this.state, from: this.me });
        refreshPresence();
      } else if (msg.t === 'snapshot') {
        if (Object.keys(this.state).length === 0) this._replaceState(msg.state);
        refreshPresence();
      } else {
        this._receive(msg);
      }
    };
    this.connected = true;
    this.present = new Set([this.me]);
    this._bc.postMessage({ t: 'join', from: this.me });
    setInterval(() => {
      this._bc.postMessage({ t: 'here', from: this.me });
      refreshPresence();
    }, 700);
    this._emitStatus();
  }

  /* ---------- start ---------- */

  /** Reads role and key from the link or from this phone's memory. Returns false if a role is still needed. */
  init() {
    const params = new URLSearchParams(location.search);
    let saved = {};
    const raw = localStorage.getItem(ROOM_STORE);
    if (raw !== null) {
      try {
        saved = JSON.parse(raw) || {};
      } catch (err) {
        console.error('Saved room details were unreadable, asking again:', err);
      }
    }

    this.local = params.get('local') === '1';
    // Testing against a relay on this computer only; a link can never point the key elsewhere.
    const relay = params.get('relay');
    this.relayUrl = relay && /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(relay) ? relay : RELAY_URL;
    const asRole = params.get('as');
    this.me = ROLES.includes(asRole) ? asRole : ROLES.includes(saved.role) ? saved.role : null;
    this.key = params.get('k') || saved.key || null;

    if (!this.local) {
      localStorage.setItem(ROOM_STORE, JSON.stringify({ role: this.me, key: this.key }));
      // Keep the key out of the address bar once it is remembered.
      if (params.has('k')) {
        params.delete('k');
        const q = params.toString();
        history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash);
      }
      if (!this.key) {
        this.fatal = 'nokey';
        return true;
      }
    }
    return this.me !== null;
  }

  chooseRole(role) {
    if (!ROLES.includes(role)) throw new Error(`Unknown role: ${role}`);
    this.me = role;
    if (!this.local) localStorage.setItem(ROOM_STORE, JSON.stringify({ role, key: this.key }));
  }

  connect() {
    if (this.fatal) {
      this._emitStatus();
      return;
    }
    if (this.local) {
      this._connectLocal();
    } else {
      this._connectRelay();
      this._keepAlive();
    }
  }
}

window.room = new Room();
