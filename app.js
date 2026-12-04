'use strict';

/* ================= Content: edit freely ================= */

let ROUNDS = [
  {
    name: 'Light',
    questions: [
      "What's one small thing that made your week better?",
      'Describe your perfect lazy Sunday, hour by hour.',
      'What song have you had on repeat lately?',
      'If we could teleport anywhere for dinner right now, where are we going?',
      "What's a food you would defend to the end?",
      'What did you want to be when you were little?',
      "What's something you're weirdly good at?",
      "What's the best thing you've watched this year?",
    ],
  },
  {
    name: 'Deeper',
    questions: [
      "What's something you're proud of that you rarely talk about?",
      'Who shaped you the most growing up?',
      'On a hard day, do you want space or someone close?',
      "What's a dream you haven't told many people?",
      "What's something you've changed your mind about recently?",
      'When do you feel most like yourself?',
      "What's a memory you'd relive exactly as it was?",
      'What does a really good day with someone look like to you?',
    ],
  },
  {
    name: 'Sweet',
    questions: [
      'What did you think of me the first time we talked?',
      "What's something small I do that you like?",
      "What's a moment with me you keep thinking about?",
      'Where should our first trip together be?',
      'Describe me in three words. No thinking.',
      "What's something you want us to do that we haven't done yet?",
      'Which song would be ours?',
      'What made you say yes to tonight?',
    ],
  },
];

let PAIRS = [
  ['Coffee', 'Tea'],
  ['Sunrise', 'Sunset'],
  ['Beach', 'Mountains'],
  ['Texting', 'Calling'],
  ['Sweet', 'Salty'],
  ['Night in', 'Night out'],
  ["Za'atar manoushe", 'Cheese manoushe'],
  ['Cats', 'Dogs'],
  ['Summer', 'Winter'],
  ['Plan everything', 'Go with the flow'],
  ['Road trip', 'Flight'],
  ['Books', 'Films'],
  ['Early bird', 'Night owl'],
  ['Slow dance', 'Silly dance'],
  ['Love letter', 'Surprise visit'],
];

// `other` is the person who is not doing the dare.
let DARES = [
  { label: 'Sing', text: (other) => `Sing one line of a song that reminds you of ${other}.` },
  { label: 'Room tour', text: () => 'Give a 30-second tour of wherever you are right now.' },
  { label: 'Impression', text: (other) => `Do your best impression of ${other}.` },
  { label: 'Story', text: (other) => `Tell ${other} a childhood story they've never heard.` },
  { label: 'Three things', text: (other) => `Say three things you like about ${other}. Fast, no thinking.` },
  { label: 'Teach me', text: (other) => `Teach ${other} a word, a dance move, or a weird skill.` },
  { label: 'Funny face', text: () => 'Make your funniest face and hold it for five seconds.' },
  { label: 'Show & tell', text: (other) => `Show ${other} your favourite thing in the room and say why.` },
];

let PLANS = [
  { icon: '🌅', text: 'A sunset walk by the sea' },
  { icon: '🍝', text: 'Dinner somewhere new' },
  { icon: '🍳', text: 'Cooking together' },
  { icon: '☕', text: 'Coffee and a long talk' },
  { icon: '⛰️', text: 'A day in the mountains' },
  { icon: '🎁', text: 'Surprise me' },
];

let NO_LINES = ['No', 'Are you sure?', 'Think again', 'Yara…', 'Wrong button', 'Nice try', 'It only goes one way'];


/* ================= Helpers ================= */

const room = window.room;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const SVG_NS = 'http://www.w3.org/2000/svg';

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function restartAnimation(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function validIndex(i, length) {
  return Number.isInteger(i) && i >= 0 && i < length;
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

const otherOf = (role) => (role === 'layth' ? 'yara' : 'layth');
const nameOf = (role) => room.name(role);

/* ================= Overlay ================= */

const overlay = $('#overlay');
const ovCard = $('#ov-card');
let overlayTag = null;
let countdownTimer = 0;

function openOverlay(...nodes) {
  overlayTag = null;
  ovCard.replaceChildren(...nodes);
  overlay.hidden = false;
  const first = ovCard.querySelector('button, a');
  if (first) first.focus({ preventScroll: true });
}

function closeOverlay() {
  clearTimeout(countdownTimer);
  overlayTag = null;
  if (overlay.hidden) return;
  overlay.hidden = true;
  ovCard.replaceChildren();
}

ovCard.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act="close"]');
  if (btn) closeOverlay();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !overlay.hidden) closeOverlay();
});

/** 3-2-1 in the overlay, then onDone(). `tag` lets later code know what the overlay is showing. */
function countdown(tag, onDone) {
  let n = 3;
  const num = h('p', { class: 'ov-count tick', 'aria-live': 'assertive' }, '3');
  openOverlay(num);
  overlayTag = tag;
  const step = () => {
    n -= 1;
    if (n === 0) {
      onDone();
      return;
    }
    num.textContent = String(n);
    restartAnimation(num, 'tick');
    countdownTimer = setTimeout(step, 800);
  };
  countdownTimer = setTimeout(step, 800);
}

/* ================= Heart bursts ================= */

const heartsCanvas = $('#hearts');
const hctx = heartsCanvas.getContext('2d');
const HEART_COLORS = ['#f59ac3', '#d84a86', '#e8b4a0', '#fcf1f4'];
let hearts = [];
let heartRaf = 0;
let heartLast = 0;

function drawHeart(ctx, size) {
  ctx.beginPath();
  ctx.moveTo(0, 0.35 * size);
  ctx.bezierCurveTo(-0.6 * size, -0.05 * size, -0.35 * size, -0.62 * size, 0, -0.28 * size);
  ctx.bezierCurveTo(0.35 * size, -0.62 * size, 0.6 * size, -0.05 * size, 0, 0.35 * size);
  ctx.fill();
}

function burst(count) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (!heartRaf) {
    heartsCanvas.width = Math.round(window.innerWidth * dpr);
    heartsCanvas.height = Math.round(window.innerHeight * dpr);
    hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const n = reduceMotion.matches ? Math.min(count, 14) : count;
  for (let i = 0; i < n; i += 1) {
    hearts.push({
      x: window.innerWidth / 2 + (Math.random() - 0.5) * 90,
      y: window.innerHeight * 0.62,
      vx: (Math.random() - 0.5) * 7,
      vy: -(4 + Math.random() * 7),
      size: 12 + Math.random() * 20,
      rot: (Math.random() - 0.5) * 0.8,
      vr: (Math.random() - 0.5) * 0.05,
      color: HEART_COLORS[i % HEART_COLORS.length],
      life: 0,
      max: 170 + Math.random() * 80,
    });
  }
  if (!heartRaf) {
    heartLast = performance.now();
    heartRaf = requestAnimationFrame(heartTick);
  }
}

function heartTick(now) {
  const dt = Math.min(2.5, (now - heartLast) / 16.67);
  heartLast = now;
  hctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  hearts = hearts.filter((p) => p.life < p.max);
  for (const p of hearts) {
    p.life += dt;
    p.vy += 0.1 * dt;
    p.vx *= 0.985;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    const age = p.life / p.max;
    hctx.save();
    hctx.globalAlpha = age < 0.6 ? 1 : Math.max(0, 1 - (age - 0.6) / 0.4);
    hctx.translate(p.x, p.y);
    hctx.rotate(p.rot);
    hctx.fillStyle = p.color;
    drawHeart(hctx, p.size);
    hctx.restore();
  }
  if (hearts.length) {
    heartRaf = requestAnimationFrame(heartTick);
  } else {
    heartRaf = 0;
    hctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

/* ================= Toast ================= */

let toastEl = null;
let toastTimer = 0;
function toast(text) {
  if (!toastEl) {
    toastEl = h('p', { class: 'toast', role: 'status' });
    document.body.append(toastEl);
  }
  toastEl.textContent = text;
  restartAnimation(toastEl, 'show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

/* ================= Screens and shared navigation ================= */

const GAME_SCREENS = ['four', 'ttt', 'rps', 'dots', 'mind'];
const PLAYABLE = ['questions', 'thisthat', 'wheel', 'draw', ...GAME_SCREENS];
const SHARED_SCREENS = ['hub', ...PLAYABLE, 'finale'];
const ALL_SCREENS = ['nokey', 'who', 'intro', ...SHARED_SCREENS];
const GAMES = {};
let current = null;

function registerGame(id, hooks) {
  if (!GAME_SCREENS.includes(id)) throw new Error(`Unknown game id: ${id}`);
  GAMES[id] = hooks;
  if (current === id && hooks.enter) hooks.enter();
}

window.OurNight = { room, h, svgEl, burst, openOverlay, closeOverlay, restartAnimation, registerGame };

function started() {
  return room.get('opened') === true && SHARED_SCREENS.includes(room.get('screen'));
}

function desiredScreen() {
  if (room.fatal) return 'nokey';
  if (!room.me) return 'who';
  return started() ? room.get('screen') : 'intro';
}

function render() {
  const next = desiredScreen();
  if (location.hash.slice(1) !== next) history.replaceState(null, '', `#${next}`);
  show(next);
  updatePresence();
  $('#love-btn').hidden = room.fatal !== null || !room.me || !started();
}

// A tap on any in-page link moves BOTH phones: the hash becomes the shared screen.
function onHashChange() {
  const asked = location.hash.slice(1);
  if (started() && SHARED_SCREENS.includes(asked) && asked !== room.get('screen')) {
    room.set('screen', asked);
  }
  render();
}

const ENTER = {
  nokey: () => {
    $('#nokey-text').textContent = room.fatal === 'denied'
      ? "This link's key doesn't match our room. Open the exact link Layth sent you."
      : 'This link is missing its key. Open the exact link Layth sent you.';
  },
  who: () => {},
  intro: enterIntro,
  hub: renderHub,
  questions: () => renderCard(),
  thisthat: renderTT,
  wheel: enterWheel,
  draw: enterDraw,
  finale: () => {
    finStepShown = null;
    renderFinale();
  },
};
const LEAVE = { draw: leaveDraw };

function show(next) {
  if (next === current) return;
  if (current) {
    if (LEAVE[current]) LEAVE[current]();
    if (GAMES[current] && GAMES[current].leave) GAMES[current].leave();
  }
  closeOverlay();

  for (const id of ALL_SCREENS) $(`#${id}`).hidden = id !== next;
  const screen = $(`#${next}`);
  restartAnimation(screen, 'enter');
  current = next;

  if (PLAYABLE.includes(next)) {
    const visited = isObject(room.get('visited')) ? room.get('visited') : {};
    if (!visited[next]) room.set('visited', { ...visited, [next]: true });
  }

  if (ENTER[next]) ENTER[next]();
  else if (GAMES[next] && GAMES[next].enter) GAMES[next].enter();

  window.scrollTo(0, 0);
  if (next !== 'intro') {
    const heading = $$('h1[tabindex="-1"], h2[tabindex="-1"]', screen).find((el) => el.offsetParent !== null);
    if (heading) heading.focus({ preventScroll: true });
  }
}

/* ================= Presence ================= */

const presenceEl = $('#presence');

function updatePresence() {
  const other = room.me ? otherOf(room.me) : null;

  // Waiting room on the envelope screen
  for (const el of $$('.lobby-person')) el.classList.toggle('here', room.present.has(el.dataset.role));
  const envelopeBtn = $('#envelope');
  const hint = $('#env-hint');
  if (!room.me || room.fatal) {
    envelopeBtn.disabled = true;
  } else if (!room.connected) {
    envelopeBtn.disabled = true;
    hint.textContent = 'Connecting…';
  } else if (!room.bothHere()) {
    envelopeBtn.disabled = true;
    hint.textContent = `Waiting for ${nameOf(other)} to open the link…`;
  } else {
    envelopeBtn.disabled = false;
    hint.textContent = "You're both here. Tap the envelope.";
  }

  // Small status pill once the night has started
  if (room.fatal || !room.me || !started()) {
    presenceEl.hidden = true;
    return;
  }
  presenceEl.hidden = false;
  presenceEl.classList.remove('ok', 'warn');
  if (!room.connected) {
    presenceEl.textContent = 'Reconnecting…';
    presenceEl.classList.add('warn');
  } else if (room.bothHere()) {
    presenceEl.textContent = `${nameOf(other)} is here`;
    presenceEl.classList.add('ok');
  } else {
    presenceEl.textContent = `Waiting for ${nameOf(other)}…`;
    presenceEl.classList.add('warn');
  }
}

/* ================= Who is this ================= */

for (const btn of $$('.who-btn')) {
  btn.addEventListener('click', () => {
    room.chooseRole(btn.dataset.role);
    room.connect();
    render();
  });
}

/* ================= Envelope and letter ================= */

const envelope = $('#envelope');
const envStage = $('#env-stage');
const letter = $('#letter');
let envelopeOpened = false;

function showLetter(animated) {
  envStage.hidden = true;
  letter.hidden = false;
  if (animated) {
    requestAnimationFrame(() => requestAnimationFrame(() => letter.classList.add('shown')));
  } else {
    letter.classList.add('shown');
  }
  $('.letter-greeting').focus({ preventScroll: true });
}

function openEnvelope() {
  if (envelopeOpened) return;
  envelopeOpened = true;
  envelope.classList.add('open');
  setTimeout(() => showLetter(true), reduceMotion.matches ? 60 : 1150);
}

function enterIntro() {
  if (room.get('opened') === true) {
    envelopeOpened = true;
    showLetter(false);
  } else {
    envelopeOpened = false;
    envelope.classList.remove('open');
    envStage.hidden = false;
    letter.hidden = true;
    letter.classList.remove('shown');
  }
}

envelope.addEventListener('click', () => {
  if (!room.bothHere()) return;
  room.set('opened', true);
});

$('#letter-start').addEventListener('click', () => {
  room.set('screen', 'hub');
});

/* ================= Hub and the heart constellation ================= */

// Fourteen points on the classic parametric heart, starting at the top dip and going clockwise:
// games light up to twelve of them, her yes lights the last two and closes the heart.
const HEART = Array.from({ length: 14 }, (_, k) => {
  const t = (k * 2 * Math.PI) / 14;
  return [
    16 * Math.sin(t) ** 3,
    -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
  ];
});
let litShown = 0;

function segmentLit(i, lit) {
  return i === HEART.length - 1 ? lit === HEART.length : i + 1 < lit;
}

function saidYes() {
  const fin = room.get('fin');
  return isObject(fin) && fin.step === 'yes';
}

function renderHub() {
  const visited = isObject(room.get('visited')) ? room.get('visited') : {};
  const played = PLAYABLE.filter((g) => visited[g]).length;
  const lit = Math.min(12, Math.round((played * 12) / PLAYABLE.length)) + (saidYes() ? 2 : 0);

  const svg = $('#constellation');
  svg.replaceChildren();
  svg.setAttribute('viewBox', '-20 -17 40 37');

  if (saidYes()) {
    svg.append(svgEl('polygon', { class: 'c-fill', points: HEART.map((p) => p.join(',')).join(' ') }));
  }

  let freshCount = 0;
  HEART.forEach((p, i) => {
    const q = HEART[(i + 1) % HEART.length];
    const on = segmentLit(i, lit);
    const line = svgEl('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: on ? 'c-line on' : 'c-line' });
    if (on && !segmentLit(i, litShown)) {
      line.setAttribute('pathLength', '1');
      line.classList.add('fresh');
      line.style.animationDelay = `${0.25 + freshCount * 0.18}s`;
      freshCount += 1;
    }
    svg.append(line);
  });

  HEART.forEach((p, i) => {
    const on = i < lit;
    if (on) svg.append(svgEl('circle', { cx: p[0], cy: p[1], r: 1.6, class: 'c-glow' }));
    svg.append(svgEl('circle', { cx: p[0], cy: p[1], r: on ? 0.75 : 0.45, class: on ? 'c-star on' : 'c-star' }));
  });

  const nameL = svgEl('text', { x: -9.5, y: -14, class: 'c-name' });
  nameL.textContent = 'Layth';
  const nameY = svgEl('text', { x: 9.5, y: -14, class: 'c-name' });
  nameY.textContent = 'Yara';
  svg.append(nameL, nameY);
  litShown = lit;

  const progress = $('#hub-progress');
  if (saidYes()) progress.textContent = 'The heart is complete.';
  else if (played === 0) progress.textContent = 'Every game we play lights up more of the sky.';
  else if (played < PLAYABLE.length) progress.textContent = `${played} of ${PLAYABLE.length} played. Keep going.`;
  else progress.textContent = 'Everything played. One question left.';
  svg.setAttribute('aria-label', `${progress.textContent} A constellation that turns into a heart as we play.`);

  for (const stop of $$('.stop')) {
    const name = stop.dataset.stop;
    const done = name === 'finale' ? saidYes() : Boolean(visited[name]);
    stop.classList.toggle('done', done);
    $('.stop-done', stop).textContent = done ? (name === 'finale' ? 'Said yes' : 'Played') : '';
  }
}

/* ================= Question cards (shared deck) ================= */

const qCard = $('#qcard');
const qInner = $('#qcard-inner');
let qShownId = null;

function qState() {
  const q = room.get('q');
  const round = isObject(q) && validIndex(q.round, ROUNDS.length) ? q.round : 0;
  const cards = isObject(q) && Array.isArray(q.cards) && q.cards.length === ROUNDS.length
    ? q.cards.map((c, r) => (validIndex(c, ROUNDS[r].questions.length) ? c : 0))
    : [0, 0, 0];
  return { round, cards, flipped: isObject(q) && q.flipped === true };
}

function renderCard() {
  const q = qState();
  const round = ROUNDS[q.round];
  const i = q.cards[q.round];
  const id = `${q.round}:${i}`;

  if (id !== qShownId) {
    // Turn the card face-down instantly so the next question is never seen mid-flip.
    qInner.style.transition = 'none';
    qCard.classList.remove('flipped');
    void qInner.offsetWidth;
    qInner.style.transition = '';
    qCard.dataset.round = String(q.round);
    $('#q-round').textContent = `${round.name} round`;
    $('#q-text').textContent = round.questions[i];
    $('#q-turn').textContent = `${i % 2 === 0 ? 'Yara' : 'Layth'} answers first`;
    $('#q-count').textContent = `Card ${i + 1} of ${round.questions.length}`;
    if (qShownId !== null && current === 'questions') restartAnimation(qCard, 'deal');
    qShownId = id;
  }
  qCard.classList.toggle('flipped', q.flipped);

  for (const btn of $$('.round')) btn.setAttribute('aria-pressed', String(Number(btn.dataset.round) === q.round));
  $('#q-prev').disabled = i === 0;
  const isLast = i === round.questions.length - 1;
  let nextLabel = 'Next card';
  if (isLast) nextLabel = q.round < ROUNDS.length - 1 ? `Start the ${ROUNDS[q.round + 1].name.toLowerCase()} round` : 'Back to our night';
  $('#q-next').textContent = nextLabel;
}

qCard.addEventListener('click', () => {
  const q = qState();
  room.set('q', { ...q, flipped: !q.flipped });
});

$('#q-next').addEventListener('click', () => {
  const q = qState();
  const i = q.cards[q.round];
  const cards = [...q.cards];
  let round = q.round;
  if (i < ROUNDS[round].questions.length - 1) {
    cards[round] = i + 1;
  } else if (round < ROUNDS.length - 1) {
    round += 1;
    cards[round] = 0;
  } else {
    location.hash = 'hub';
    return;
  }
  room.set('q', { round, cards, flipped: false });
});

$('#q-prev').addEventListener('click', () => {
  const q = qState();
  if (q.cards[q.round] === 0) return;
  const cards = [...q.cards];
  cards[q.round] -= 1;
  room.set('q', { round: q.round, cards, flipped: false });
});

for (const btn of $$('.round')) {
  btn.addEventListener('click', () => {
    const q = qState();
    const r = Number(btn.dataset.round);
    if (r === q.round) return;
    room.set('q', { round: r, cards: q.cards, flipped: false });
  });
}

room.watch('q', renderCard);

/* ================= This or that (secret picks, shared reveal) ================= */

const ttA = $('#tt-a');
const ttB = $('#tt-b');
let ttRevealed = null;

function ttState() {
  const tt = room.get('tt');
  return {
    i: isObject(tt) && Number.isInteger(tt.i) && tt.i >= 0 ? tt.i : 0,
    matches: isObject(tt) && Number.isInteger(tt.matches) ? tt.matches : 0,
    game: isObject(tt) && Number.isInteger(tt.game) ? tt.game : 0,
  };
}

function ttPickOf(role, tt) {
  const p = room.get(`tt.${role}`);
  return isObject(p) && p.i === tt.i && p.game === tt.game && (p.pick === 0 || p.pick === 1) ? p.pick : null;
}

function matchesLabel(n) {
  return n === 1 ? '1 match' : `${n} matches`;
}

function renderTT() {
  const tt = ttState();
  const done = tt.i >= PAIRS.length;
  $('#tt-game').hidden = done;
  $('#tt-done').hidden = !done;
  if (done) {
    const m = tt.matches;
    let verdict = 'Opposites, then. More to learn about each other.';
    if (m >= 11) verdict = 'Basically the same person.';
    else if (m >= 7) verdict = 'A good mix of same and different.';
    $('#tt-summary').textContent = `You matched on ${m} of ${PAIRS.length}. ${verdict}`;
    return;
  }

  const [a, b] = PAIRS[tt.i];
  ttA.textContent = a;
  ttB.textContent = b;
  const mine = ttPickOf(room.me, tt);
  const theirs = ttPickOf(room.other, tt);
  ttA.setAttribute('aria-pressed', String(mine === 0));
  ttB.setAttribute('aria-pressed', String(mine === 1));
  $('#tt-count').textContent = `Pair ${tt.i + 1} of ${PAIRS.length}`;
  $('#tt-matches').textContent = matchesLabel(tt.matches);

  const other = nameOf(room.other);
  let status;
  if (mine === null && theirs === null) status = `Pick one. ${other} can't see it until you've both picked.`;
  else if (mine === null) status = `${other} has picked. Your turn.`;
  else if (theirs === null) status = `Waiting for ${other} to pick… You can still change yours.`;
  else status = 'Both picked!';
  $('#tt-status').textContent = status;

  const revealId = `${tt.game}:${tt.i}`;
  if (mine !== null && theirs !== null && ttRevealed !== revealId && current === 'thisthat') {
    ttRevealed = revealId;
    revealTT(tt, { [room.me]: mine, [room.other]: theirs });
  } else if (overlayTag && overlayTag.startsWith('tt:') && overlayTag !== `tt:${revealId}`) {
    closeOverlay();
  }
}

function revealTT(tt, picks) {
  const [a, b] = PAIRS[tt.i];
  const word = (role) => (picks[role] === 0 ? a : b);
  const matched = picks.layth === picks.yara;
  countdown(`tt:${tt.game}:${tt.i}`, () => {
    openOverlay(
      h('div', { class: 'reveal-pair' },
        h('div', { class: 'reveal-side side-layth' }, h('span', { class: 'reveal-name' }, 'Layth'), h('span', { class: 'reveal-word' }, word('layth'))),
        h('div', { class: 'reveal-side side-yara' }, h('span', { class: 'reveal-name' }, 'Yara'), h('span', { class: 'reveal-word' }, word('yara'))),
      ),
      h('p', { class: 'ov-big reveal-verdict' }, matched ? 'Match!' : 'Opposites'),
      h('div', { class: 'ov-actions' }, h('button', { class: 'btn btn-gold', type: 'button', id: 'tt-next' }, 'Next pair')),
    );
    overlayTag = `tt:${tt.game}:${tt.i}`;
    if (matched) burst(46);
    $('#tt-next').addEventListener('click', () => {
      const now = ttState();
      if (now.i !== tt.i || now.game !== tt.game) {
        closeOverlay();
        return;
      }
      room.set('tt', { i: tt.i + 1, matches: tt.matches + (matched ? 1 : 0), game: tt.game });
    });
  });
}

[ttA, ttB].forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    const tt = ttState();
    if (tt.i >= PAIRS.length) return;
    if (ttPickOf(room.me, tt) !== null && ttPickOf(room.other, tt) !== null) return;
    room.set(`tt.${room.me}`, { i: tt.i, game: tt.game, pick: idx });
  });
});

$('#tt-again').addEventListener('click', () => {
  const tt = ttState();
  room.set('tt', { i: 0, matches: 0, game: tt.game + 1 });
});

room.watch('tt', () => { if (current === 'thisthat') renderTT(); });
room.watch('tt.layth', () => { if (current === 'thisthat') renderTT(); });
room.watch('tt.yara', () => { if (current === 'thisthat') renderTT(); });

/* ================= Spin the wheel (both wheels turn together) ================= */

const disc = $('#wheel-disc');
const wheelSvg = $('#wheel-svg');
const spinBtn = $('#wheel-spin');
const SLICE_FILL = ['#d84a86', '#e8b4a0', '#2b1a24', '#f59ac3'];
const SLICE_INK = ['#fbe9ee', '#2a1520', '#fcf1f4', '#2a1520'];
let wheelSeen = -1;
let spinning = false;

function buildWheel() {
  wheelSvg.replaceChildren();
  const n = DARES.length;
  const step = 360 / n;
  const r = 96;
  const rad = (deg) => (deg * Math.PI) / 180;
  DARES.forEach((dare, i) => {
    const a0 = rad(i * step - 90);
    const a1 = rad((i + 1) * step - 90);
    const d = `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
    wheelSvg.append(svgEl('path', { d, fill: SLICE_FILL[i % SLICE_FILL.length] }));
    const mid = i * step + step / 2 - 90;
    const label = svgEl('text', { transform: `rotate(${mid}) translate(60 0)`, fill: SLICE_INK[i % SLICE_INK.length], class: 'slice-label' });
    label.textContent = dare.label;
    wheelSvg.append(label);
  });
  wheelSvg.append(svgEl('circle', { r: 97, fill: 'none', stroke: '#fcf1f4', 'stroke-width': 2, opacity: 0.5 }));
}

function wheelState() {
  const w = room.get('wheel');
  if (!isObject(w) || !Number.isInteger(w.n) || typeof w.rot !== 'number' || !validIndex(w.idx, DARES.length)) return null;
  return w;
}

function wheelNext() {
  const next = room.get('wheel.next');
  return next === 'layth' || next === 'yara' ? next : 'yara';
}

function showDare(w) {
  if (!w) {
    $('#dare-who').textContent = `${nameOf(wheelNext())} goes first`;
    $('#dare-text').textContent = 'Spin to find out what happens.';
    return;
  }
  $('#dare-who').textContent = w.who === room.me ? 'Your turn' : `${nameOf(w.who)}'s turn`;
  $('#dare-text').textContent = DARES[w.idx].text(nameOf(otherOf(w.who)));
}

function renderTurnsLine() {
  const next = wheelNext();
  $('#turns-line').textContent = next === room.me ? 'Up next: you' : `Up next: ${nameOf(next)}`;
}

function setDisc(rot, animate) {
  if (!animate) {
    disc.style.transition = 'none';
    disc.style.transform = `rotate(${rot}deg)`;
    void disc.offsetWidth;
    disc.style.transition = '';
    return;
  }
  disc.style.transform = `rotate(${rot}deg)`;
}

function enterWheel() {
  const w = wheelState();
  spinning = false;
  spinBtn.disabled = false;
  setDisc(w ? w.rot : 0, false);
  wheelSeen = w ? w.n : 0;
  showDare(w);
  renderTurnsLine();
}

room.watch('wheel', () => {
  const w = wheelState();
  if (current !== 'wheel') return;
  if (!w) {
    enterWheel();
    return;
  }
  if (w.n <= wheelSeen) return;
  wheelSeen = w.n;
  spinning = true;
  spinBtn.disabled = true;
  $('#dare-who').textContent = w.who === room.me ? 'Your turn' : `${nameOf(w.who)}'s turn`;
  $('#dare-text').textContent = 'Spinning…';
  setDisc(w.rot, true);
});
room.watch('wheel.next', () => { if (current === 'wheel') renderTurnsLine(); });

disc.addEventListener('transitionend', (e) => {
  if (e.propertyName !== 'transform' || !spinning) return;
  spinning = false;
  spinBtn.disabled = false;
  showDare(wheelState());
  restartAnimation($('#dare'), 'pop');
});

spinBtn.addEventListener('click', () => {
  if (spinning) return;
  const w = wheelState();
  const base = w ? w.rot : 0;
  const rot = base + 360 * 5 + Math.random() * 360;
  const step = 360 / DARES.length;
  // The pointer sits at the top; find which slice the clockwise rotation brings under it.
  const underPointer = (360 - (rot % 360)) % 360;
  const idx = Math.floor(underPointer / step) % DARES.length;
  const who = wheelNext();
  room.set('wheel', { n: (w ? w.n : 0) + 1, rot, idx, who });
  room.set('wheel.next', otherOf(who));
});

/* ================= Draw each other (shared timer, side-by-side reveal) ================= */

const pad = $('#pad');
const padWrap = $('#pad-wrap');
const pctx = pad.getContext('2d');
const padTimer = $('#pad-timer');
const drawStart = $('#draw-start');
const PAPER = '#fcf1f4';
const DRAW_SECONDS = 60;
let padW = 0;
let padH = 0;
let ink = '#2a1520';
let brush = 4;
let drawing = false;
let lastPt = null;
let timerId = 0;
let timeLeft = DRAW_SECONDS;
let drawSeen = null;
let drawRevealed = null;

function sizePad() {
  const w = Math.round(padWrap.clientWidth);
  const ht = Math.round(padWrap.clientHeight);
  if (w === 0 || ht === 0 || (w === padW && ht === padH)) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Keep the drawing when the phone rotates or the address bar resizes the page.
  let snapshot = null;
  if (padW > 0) {
    snapshot = document.createElement('canvas');
    snapshot.width = pad.width;
    snapshot.height = pad.height;
    snapshot.getContext('2d').drawImage(pad, 0, 0);
  }
  pad.width = Math.round(w * dpr);
  pad.height = Math.round(ht * dpr);
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pctx.fillStyle = PAPER;
  pctx.fillRect(0, 0, w, ht);
  if (snapshot) pctx.drawImage(snapshot, 0, 0, w, ht);
  pctx.lineCap = 'round';
  pctx.lineJoin = 'round';
  padW = w;
  padH = ht;
}

new ResizeObserver(sizePad).observe(padWrap);

function clearPad() {
  pctx.fillStyle = PAPER;
  pctx.fillRect(0, 0, padW, padH);
}

function padPoint(e) {
  const r = pad.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

pad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pad.setPointerCapture(e.pointerId);
  drawing = true;
  lastPt = padPoint(e);
  pctx.fillStyle = ink;
  pctx.beginPath();
  pctx.arc(lastPt.x, lastPt.y, brush / 2, 0, Math.PI * 2);
  pctx.fill();
});

pad.addEventListener('pointermove', (e) => {
  if (!drawing || lastPt === null) return;
  const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
  const events = coalesced.length ? coalesced : [e];
  pctx.strokeStyle = ink;
  pctx.lineWidth = brush;
  for (const ev of events) {
    const p = padPoint(ev);
    pctx.beginPath();
    pctx.moveTo(lastPt.x, lastPt.y);
    pctx.lineTo(p.x, p.y);
    pctx.stroke();
    lastPt = p;
  }
});

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  pad.addEventListener(type, () => {
    drawing = false;
    lastPt = null;
  });
}

for (const btn of $$('.swatch')) {
  btn.addEventListener('click', () => {
    ink = btn.dataset.ink;
    for (const b of $$('.swatch')) b.setAttribute('aria-pressed', String(b === btn));
  });
}

for (const btn of $$('.size')) {
  btn.addEventListener('click', () => {
    brush = Number(btn.dataset.size);
    for (const b of $$('.size')) b.setAttribute('aria-pressed', String(b === btn));
  });
}

$('#draw-clear').addEventListener('click', clearPad);

function formatTime(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function stopTimer() {
  clearInterval(timerId);
  timerId = 0;
  timeLeft = DRAW_SECONDS;
  padTimer.textContent = formatTime(timeLeft);
  padTimer.classList.remove('urgent');
  drawStart.disabled = false;
  drawStart.textContent = 'Start timer';
}

function drawRound() {
  const d = room.get('draw');
  return isObject(d) && Number.isInteger(d.round) ? d.round : 0;
}

/** The drawing as a small JPEG, so it fits comfortably in one message. */
function exportDrawing() {
  const scale = Math.min(1, 360 / padW);
  const out = document.createElement('canvas');
  out.width = Math.round(padW * scale);
  out.height = Math.round(padH * scale);
  out.getContext('2d').drawImage(pad, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.72);
}

function startLocalTimer(round) {
  stopTimer();
  clearPad();
  drawStart.disabled = true;
  drawStart.textContent = 'Drawing…';
  timerId = setInterval(() => {
    timeLeft -= 1;
    padTimer.textContent = formatTime(timeLeft);
    padTimer.classList.toggle('urgent', timeLeft <= 10);
    if (timeLeft <= 0) {
      stopTimer();
      padTimer.textContent = '0:00';
      room.set(`draw.${room.me}`, { round, img: exportDrawing() });
      if (drawRevealed !== round) {
        openOverlay(
          h('p', { class: 'ov-big' }, 'Pens down'),
          h('p', { class: 'ov-text' }, `Waiting for ${nameOf(room.other)}'s drawing…`),
        );
        overlayTag = `draw-wait:${round}`;
      }
      maybeRevealDrawings();
    }
  }, 1000);
}

function drawingOf(role, round) {
  const d = room.get(`draw.${role}`);
  return isObject(d) && d.round === round && typeof d.img === 'string' && d.img.startsWith('data:image/') ? d.img : null;
}

function maybeRevealDrawings() {
  const round = drawRound();
  if (current !== 'draw' || round === 0 || drawRevealed === round) return;
  const mineImg = drawingOf('layth', round);
  const herImg = drawingOf('yara', round);
  if (!mineImg || !herImg) return;
  drawRevealed = round;
  openOverlay(
    h('p', { class: 'ov-small' }, 'The big reveal'),
    h('div', { class: 'reveal-drawings' },
      h('figure', {}, h('img', { src: mineImg, alt: "Layth's drawing of Yara" }), h('figcaption', {}, 'Layth drew Yara')),
      h('figure', {}, h('img', { src: herImg, alt: "Yara's drawing of Layth" }), h('figcaption', {}, 'Yara drew Layth')),
    ),
    h('p', { class: 'ov-text' }, 'Who nailed it?'),
    h('div', { class: 'ov-actions' }, h('button', { class: 'btn btn-gold', type: 'button', 'data-act': 'close' }, 'Back to drawing')),
  );
  overlayTag = `draw-reveal:${round}`;
  burst(40);
}

$('#draw-start').addEventListener('click', () => {
  room.set('draw', { round: drawRound() + 1 });
});

room.watch('draw', () => {
  if (current !== 'draw') return;
  const round = drawRound();
  if (round > 0 && round !== drawSeen) {
    drawSeen = round;
    startLocalTimer(round);
  }
});
room.watch('draw.layth', maybeRevealDrawings);
room.watch('draw.yara', maybeRevealDrawings);

$('#draw-save').addEventListener('click', () => {
  pad.toBlob((blob) => {
    if (blob === null) {
      console.error('The drawing could not be turned into an image.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: 'our-drawing.png' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, 'image/png');
});

function enterDraw() {
  const target = nameOf(room.other);
  $('#draw-title').textContent = `Draw ${target}`;
  $('#draw-lede').textContent = `Draw ${target} from the call. Either of you starts the 60 seconds; when time's up, both drawings appear side by side.`;
  drawSeen = drawRound();
  requestAnimationFrame(sizePad);
}

function leaveDraw() {
  stopTimer();
}

/* ================= The last question (Yara answers, Layth watches) ================= */

const plansEl = $('#plans');
const finNext = $('#fin-next');
const ynZone = $('#yn-zone');
const yesBtn = $('#btn-yes');
const noBtn = $('#btn-no');
let lastDodgeAt = 0;
let finCelebrated = false;
let finStepShown = null;
// The tap on "That one" can land on Yes or No once the next view appears under the same finger.
let askArmedAt = 0;
const ASK_ARM_MS = 600;

const isAsker = () => room.me === 'yara';

function finState() {
  const f = room.get('fin');
  const step = isObject(f) && ['pick', 'ask', 'yes'].includes(f.step) ? f.step : 'pick';
  const plan = isObject(f) && validIndex(f.plan, PLANS.length) ? f.plan : null;
  return { step, plan };
}

function planLabel(plan) {
  return plan === null ? '' : `${PLANS[plan].icon} ${PLANS[plan].text}`;
}

function renderPlans(fin) {
  plansEl.replaceChildren(
    ...PLANS.map((p, i) => {
      const btn = h('button', { class: 'plan', type: 'button', role: 'radio', 'aria-checked': String(fin.plan === i) },
        h('span', { class: 'plan-icon', 'aria-hidden': 'true' }, p.icon),
        h('span', {}, p.text),
      );
      if (isAsker()) {
        btn.addEventListener('click', () => room.set('fin', { ...finState(), plan: i }));
      } else {
        btn.disabled = true;
      }
      return btn;
    }),
  );
  if (isAsker()) {
    $('#fin-pick-title').textContent = 'The last question';
    $('#fin-pick-lede').textContent = 'First, an easy one. If we planned our next date, a real one, which would you pick?';
    finNext.hidden = false;
    finNext.disabled = fin.plan === null;
    finNext.textContent = fin.plan === null ? 'Pick one first' : 'That one';
  } else {
    $('#fin-pick-title').textContent = 'Her last question';
    $('#fin-pick-lede').textContent = fin.plan === null
      ? 'Yara is choosing your next date. Watch her pick.'
      : `Yara is leaning towards: ${PLANS[fin.plan].text}.`;
    finNext.hidden = true;
  }
}

function placeNo() {
  const n = room.get('fin.no');
  const tries = isObject(n) && Number.isInteger(n.tries) ? n.tries : 0;
  noBtn.textContent = NO_LINES[Math.min(tries, NO_LINES.length - 1)];
  yesBtn.style.setProperty('--grow', String(1 + Math.min(tries, 6) * 0.1));
  if (!isObject(n) || typeof n.fx !== 'number' || typeof n.fy !== 'number') {
    noBtn.style.left = '';
    noBtn.style.top = '';
    noBtn.style.right = '';
    return;
  }
  // Positions travel as fractions so they land in the same spot on two different screen sizes.
  const zone = ynZone.getBoundingClientRect();
  const nb = noBtn.getBoundingClientRect();
  noBtn.style.right = 'auto';
  noBtn.style.left = `${n.fx * Math.max(0, zone.width - nb.width)}px`;
  noBtn.style.top = `${n.fy * Math.max(0, zone.height - nb.height)}px`;
}

function renderFinale() {
  if (current !== 'finale') return;
  const fin = finState();
  $('#fin-pick').hidden = fin.step !== 'pick';
  $('#fin-ask').hidden = fin.step !== 'ask';
  $('#fin-yes').hidden = fin.step !== 'yes';
  ynZone.classList.toggle('spectator', !isAsker());
  $('#fin-watch').hidden = isAsker();
  $('#fin-change').hidden = !isAsker();

  if (fin.step === 'pick') renderPlans(fin);
  if (fin.step === 'ask') {
    if (finStepShown !== 'ask') askArmedAt = performance.now() + ASK_ARM_MS;
    $('#fin-plan').textContent = planLabel(fin.plan);
    placeNo();
  }
  finStepShown = fin.step;
  if (fin.step === 'yes') {
    $('#fin-plan-2').textContent = planLabel(fin.plan);
    if (isAsker()) {
      $('#fin-yes-title').textContent = "It's a date.";
      $('#fin-yes-note').textContent = "I'll take care of the rest. Thank you for tonight.";
      const message = fin.plan !== null ? `It's a date ✨ Next time: ${PLANS[fin.plan].text}` : "It's a date ✨";
      $('#fin-share').href = `https://wa.me/?text=${encodeURIComponent(message)}`;
      $('#fin-share').hidden = false;
    } else {
      $('#fin-yes-title').textContent = 'She said yes.';
      $('#fin-yes-note').textContent = 'Now go and plan it.';
      $('#fin-share').hidden = true;
    }
    if (!finCelebrated) {
      finCelebrated = true;
      burst(150);
    }
  } else {
    finCelebrated = false;
  }
}

finNext.addEventListener('click', () => {
  const fin = finState();
  if (!isAsker() || fin.plan === null) return;
  room.set('fin.no', null);
  room.set('fin', { step: 'ask', plan: fin.plan });
});

$('#fin-change').addEventListener('click', () => {
  if (!isAsker()) return;
  room.set('fin', { ...finState(), step: 'pick' });
});

function dodge(e) {
  e.preventDefault();
  if (!isAsker() || performance.now() < askArmedAt) return;
  lastDodgeAt = performance.now();
  const prev = room.get('fin.no');
  const tries = (isObject(prev) && Number.isInteger(prev.tries) ? prev.tries : 0) + 1;
  noBtn.textContent = NO_LINES[Math.min(tries, NO_LINES.length - 1)];

  // Layout boxes (offset*), not on-screen rects: Yes may still be mid-grow and No mid-slide, so
  // measure Yes at the size it is about to grow to, in the zone's own coordinates.
  const nbW = noBtn.offsetWidth;
  const nbH = noBtn.offsetHeight;
  const maxX = Math.max(0, ynZone.clientWidth - nbW);
  const maxY = Math.max(0, ynZone.clientHeight - nbH);
  const grow = 1 + Math.min(tries, 6) * 0.1;
  const yesCx = yesBtn.offsetLeft + yesBtn.offsetWidth / 2;
  const yesCy = yesBtn.offsetTop + yesBtn.offsetHeight / 2;
  const halfW = (yesBtn.offsetWidth * grow) / 2 + 16;
  const halfH = (yesBtn.offsetHeight * grow) / 2 + 16;
  const clearOfYes = (x, y) => x > yesCx + halfW || x + nbW < yesCx - halfW || y > yesCy + halfH || y + nbH < yesCy - halfH;
  const hereX = noBtn.offsetLeft;
  const hereY = noBtn.offsetTop;
  const farFromHere = (x, y) => Math.hypot(x - hereX, y - hereY) > 80;

  let spot = null;
  for (let k = 0; k < 60 && spot === null; k += 1) {
    const x = Math.random() * maxX;
    const y = Math.random() * maxY;
    if (clearOfYes(x, y) && farFromHere(x, y)) spot = { x, y };
  }
  if (spot === null) {
    const corners = [{ x: 0, y: 0 }, { x: maxX, y: 0 }, { x: 0, y: maxY }, { x: maxX, y: maxY }];
    spot = corners
      .filter((c) => clearOfYes(c.x, c.y))
      .sort((a, b) => Math.hypot(b.x - hereX, b.y - hereY) - Math.hypot(a.x - hereX, a.y - hereY))[0] || corners[3];
  }
  room.set('fin.no', { fx: maxX ? spot.x / maxX : 0, fy: maxY ? spot.y / maxY : 0, tries });
}

noBtn.addEventListener('pointerenter', (e) => {
  if (e.pointerType === 'mouse') dodge(e);
});
noBtn.addEventListener('pointerdown', dodge);
// A phone tap fires pointerdown and then click; only a keyboard press should reach dodge from here.
noBtn.addEventListener('click', (e) => {
  if (performance.now() - lastDodgeAt < 700) {
    e.preventDefault();
    return;
  }
  dodge(e);
});

yesBtn.addEventListener('click', () => {
  if (!isAsker() || performance.now() < askArmedAt) return;
  room.set('fin', { ...finState(), step: 'yes' });
});

room.watch('fin', renderFinale);
room.watch('fin.no', () => { if (current === 'finale' && finState().step === 'ask') placeNo(); });

/* ================= Personal content from the relay ================= */

// Each field replaces its public default only if it is well formed; a bad field keeps the default.
function applyContent(c) {
  const strings = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === 'string' && x.trim() !== '');
  if (strings(c.letter)) $('#letter-body').replaceChildren(...c.letter.map((t) => h('p', {}, t)));
  if (Array.isArray(c.rounds) && c.rounds.length === ROUNDS.length && c.rounds.every((r) => isObject(r) && typeof r.name === 'string' && strings(r.questions))) {
    ROUNDS = c.rounds;
  }
  if (Array.isArray(c.pairs) && c.pairs.length > 0 && c.pairs.every((p) => Array.isArray(p) && p.length === 2 && strings(p))) PAIRS = c.pairs;
  if (Array.isArray(c.dares) && c.dares.length >= 4 && c.dares.every((d) => isObject(d) && typeof d.label === 'string' && typeof d.text === 'string')) {
    DARES = c.dares.map((d) => ({ label: d.label, text: (other) => d.text.replace(/\{other\}/g, other) }));
    buildWheel();
  }
  if (Array.isArray(c.plans) && c.plans.length > 0 && c.plans.every((p) => isObject(p) && typeof p.icon === 'string' && typeof p.text === 'string')) PLANS = c.plans;
  if (strings(c.noLines)) NO_LINES = c.noLines;

  qShownId = null;
  const refresh = { hub: renderHub, questions: renderCard, thisthat: renderTT, wheel: enterWheel, finale: renderFinale };
  if (refresh[current]) refresh[current]();
}

/* ================= Hearts you can send ================= */

$('#love-btn').addEventListener('click', () => {
  burst(26);
  room.send('love', { from: room.me });
});

room.on('love', () => {
  burst(26);
  toast(`${nameOf(room.other)} sent you hearts`);
});

/* ================= Starry sky ================= */

const sky = $('#sky');
const sctx = sky.getContext('2d');
const starCount = Math.max(90, Math.min(240, Math.round((window.innerWidth * window.innerHeight) / 6500)));
// Positions are stored as fractions so a resize stretches the sky instead of reshuffling it.
const STARS = Array.from({ length: starCount }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: Math.random() ** 2 * 1.3 + 0.35,
  a: 0.3 + Math.random() * 0.6,
  speed: 0.4 + Math.random() * 1.4,
  phase: Math.random() * Math.PI * 2,
  warm: Math.random() < 0.12,
}));
let skyW = 0;
let skyH = 0;
let skyRaf = 0;
let skyLast = 0;

function drawSky(now) {
  sctx.clearRect(0, 0, skyW, skyH);
  const t = now / 1000;
  for (const s of STARS) {
    const twinkle = reduceMotion.matches ? 1 : 0.6 + 0.4 * Math.sin(t * s.speed + s.phase);
    sctx.globalAlpha = s.a * twinkle;
    sctx.fillStyle = s.warm ? '#e8b4a0' : '#fcf1f4';
    sctx.beginPath();
    sctx.arc(s.x * skyW, s.y * skyH, s.r, 0, Math.PI * 2);
    sctx.fill();
  }
  sctx.globalAlpha = 1;
}

function sizeSky() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  skyW = window.innerWidth;
  skyH = window.innerHeight;
  sky.width = Math.round(skyW * dpr);
  sky.height = Math.round(skyH * dpr);
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSky(performance.now());
}

function skyLoop(now) {
  if (now - skyLast > 66) {
    drawSky(now);
    skyLast = now;
  }
  skyRaf = requestAnimationFrame(skyLoop);
}

function startSky() {
  if (reduceMotion.matches || skyRaf) return;
  skyRaf = requestAnimationFrame(skyLoop);
}

function stopSky() {
  cancelAnimationFrame(skyRaf);
  skyRaf = 0;
}

window.addEventListener('resize', sizeSky);
document.addEventListener('visibilitychange', () => (document.hidden ? stopSky() : startSky()));

/* ================= Start ================= */

room.watch('opened', (v) => {
  if (v === true && current === 'intro') openEnvelope();
  render();
});
room.watch('screen', render);
room.watch('visited', () => { if (current === 'hub') renderHub(); });
room.onStatus(render);
room.onContent(applyContent);

buildWheel();
sizeSky();
startSky();

// Runs after every deferred script, so the games in games/*.js have registered by now.
document.addEventListener('DOMContentLoaded', () => {
  localStorage.removeItem('yara-date-v1');
  const wantsReset = new URLSearchParams(location.search).get('reset') === '1';
  const hasRole = room.init();
  if (wantsReset) {
    const stopWatching = room.onStatus(() => {
      if (!room.connected) return;
      stopWatching();
      room.reset();
      const params = new URLSearchParams(location.search);
      params.delete('reset');
      const q = params.toString();
      // A real navigation, not replaceState: this page may have seen the old state before the
      // wipe, and only a fresh load forgets it (see the 'reset' case in sync.js).
      setTimeout(() => location.replace(location.pathname + (q ? `?${q}` : '') + '#intro'), 400);
    });
  }
  if (hasRole) room.connect();
  window.addEventListener('hashchange', onHashChange);
  render();
});
