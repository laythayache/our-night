'use strict';

/* ================= Content: edit freely ================= */

const ME = 'Layth';
const HER = 'Yara';

const ROUNDS = [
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

const PAIRS = [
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
const DARES = [
  { label: 'Sing', text: (other) => `Sing one line of a song that reminds you of ${other}.` },
  { label: 'Room tour', text: () => 'Give a 30-second tour of wherever you are right now.' },
  { label: 'Impression', text: (other) => `Do your best impression of ${other}.` },
  { label: 'Story', text: (other) => `Tell ${other} a childhood story they've never heard.` },
  { label: 'Three things', text: (other) => `Say three things you like about ${other}. Fast, no thinking.` },
  { label: 'Teach me', text: (other) => `Teach ${other} a word, a dance move, or a weird skill.` },
  { label: 'Funny face', text: () => 'Make your funniest face and hold it for five seconds.' },
  { label: 'Show & tell', text: (other) => `Show ${other} your favourite thing in the room and say why.` },
];

const PLANS = [
  { icon: '🌅', text: 'A sunset walk by the sea' },
  { icon: '🍝', text: 'Dinner somewhere new' },
  { icon: '🍳', text: 'Cooking together' },
  { icon: '☕', text: 'Coffee and a long talk' },
  { icon: '⛰️', text: 'A day in the mountains' },
  { icon: '🎁', text: 'Surprise me' },
];

const NO_LINES = ['No', 'Are you sure?', 'Think again', 'Yara…', 'Wrong button', 'Nice try', 'It only goes one way'];

/* ================= Helpers ================= */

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

/* ================= Saved progress ================= */

const STORE_KEY = 'yara-date-v1';

function freshState() {
  return { visited: {}, round: 0, cards: [0, 0, 0], pair: 0, matches: 0, turn: 'her', plan: null, yes: false };
}

function loadState() {
  let raw;
  try {
    raw = localStorage.getItem(STORE_KEY);
  } catch (err) {
    console.error('This browser will not keep progress between visits:', err);
    return freshState();
  }
  if (raw === null) return freshState();
  try {
    return Object.assign(freshState(), JSON.parse(raw));
  } catch (err) {
    console.error('Saved progress was unreadable, starting fresh:', err);
    return freshState();
  }
}

const state = loadState();

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Could not save progress:', err);
  }
}

/* ================= Overlay ================= */

const overlay = $('#overlay');
const ovCard = $('#ov-card');
let lastFocus = null;
let countdownTimer = 0;

function openOverlay(...nodes) {
  if (overlay.hidden) lastFocus = document.activeElement;
  ovCard.replaceChildren(...nodes);
  overlay.hidden = false;
  const first = ovCard.querySelector('button, a');
  if (first) first.focus();
}

function closeOverlay() {
  clearTimeout(countdownTimer);
  if (overlay.hidden) return;
  overlay.hidden = true;
  ovCard.replaceChildren();
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  lastFocus = null;
}

ovCard.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === 'match') ttResult(true);
  else if (act === 'miss') ttResult(false);
  else if (act === 'close') closeOverlay();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !overlay.hidden) closeOverlay();
});

/* ================= Routing ================= */

const SCREENS = ['intro', 'hub', 'questions', 'thisthat', 'wheel', 'draw', 'finale'];
const GAMES = ['questions', 'thisthat', 'wheel', 'draw'];
let current = null;

function route() {
  const asked = location.hash.slice(1);
  const next = SCREENS.includes(asked) ? asked : 'intro';
  if (next === current) return;

  if (current === 'draw') leaveDraw();
  closeOverlay();

  for (const id of SCREENS) $('#' + id).hidden = id !== next;
  const screen = $('#' + next);
  restartAnimation(screen, 'enter');

  if (GAMES.includes(next) && !state.visited[next]) {
    state.visited[next] = true;
    save();
  }

  current = next;
  ENTER[next]();
  window.scrollTo(0, 0);

  if (next !== 'intro') {
    const heading = $$('h1[tabindex="-1"], h2[tabindex="-1"]', screen).find((el) => el.offsetParent !== null);
    if (heading) heading.focus({ preventScroll: true });
  }
}

/* ================= Intro ================= */

const envelope = $('#envelope');
const envStage = $('#env-stage');
const letter = $('#letter');

function enterIntro() {
  envelope.classList.remove('open');
  envStage.hidden = false;
  letter.hidden = true;
  letter.classList.remove('shown');
}

envelope.addEventListener('click', () => {
  if (envelope.classList.contains('open')) return;
  envelope.classList.add('open');
  setTimeout(() => {
    envStage.hidden = true;
    letter.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => letter.classList.add('shown')));
    $('.letter-greeting').focus({ preventScroll: true });
  }, reduceMotion.matches ? 60 : 1150);
});

/* ================= Hub and the heart constellation ================= */

// Fourteen points on the classic parametric heart, starting at the top dip and going clockwise:
// three per game played, the last two (and the closing line) only when she says yes.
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

function renderHub() {
  const played = GAMES.filter((g) => state.visited[g]).length;
  const lit = played * 3 + (state.yes ? 2 : 0);

  const svg = $('#constellation');
  svg.replaceChildren();
  svg.setAttribute('viewBox', '-20 -17 40 37');

  if (state.yes) {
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
      line.style.animationDelay = `${0.25 + freshCount * 0.22}s`;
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
  nameL.textContent = ME;
  const nameY = svgEl('text', { x: 9.5, y: -14, class: 'c-name' });
  nameY.textContent = HER;
  svg.append(nameL, nameY);

  litShown = lit;

  const progress = $('#hub-progress');
  if (state.yes) progress.textContent = 'The heart is complete.';
  else if (played === 0) progress.textContent = 'Every game we play lights up more of the sky.';
  else if (played < GAMES.length) progress.textContent = `${played} of ${GAMES.length} games played. Keep going.`;
  else progress.textContent = 'All four played. One question left.';
  svg.setAttribute('aria-label', `${progress.textContent} A constellation that turns into a heart as we play.`);

  for (const stop of $$('.stop')) {
    const name = stop.dataset.stop;
    const done = name === 'finale' ? state.yes : Boolean(state.visited[name]);
    stop.classList.toggle('done', done);
    $('.stop-done', stop).textContent = done ? (name === 'finale' ? 'Said yes' : 'Played') : '';
  }
}

/* ================= Question cards ================= */

const qCard = $('#qcard');
const qInner = $('#qcard-inner');

function renderCard(deal) {
  if (!validIndex(state.round, ROUNDS.length)) state.round = 0;
  if (!Array.isArray(state.cards) || state.cards.length !== ROUNDS.length) state.cards = [0, 0, 0];
  const round = ROUNDS[state.round];
  if (!validIndex(state.cards[state.round], round.questions.length)) state.cards[state.round] = 0;
  const i = state.cards[state.round];

  for (const btn of $$('.round')) btn.setAttribute('aria-pressed', String(Number(btn.dataset.round) === state.round));

  // Turn the card face-down instantly so the next question is never seen mid-flip.
  qInner.style.transition = 'none';
  qCard.classList.remove('flipped');
  void qInner.offsetWidth;
  qInner.style.transition = '';

  qCard.dataset.round = String(state.round);
  $('#q-round').textContent = `${round.name} round`;
  $('#q-text').textContent = round.questions[i];
  $('#q-turn').textContent = `${i % 2 === 0 ? HER : ME} answers first`;
  $('#q-count').textContent = `Card ${i + 1} of ${round.questions.length}`;
  $('#q-prev').disabled = i === 0;

  const isLast = i === round.questions.length - 1;
  let nextLabel = 'Next card';
  if (isLast) nextLabel = state.round < ROUNDS.length - 1 ? `Start the ${ROUNDS[state.round + 1].name.toLowerCase()} round` : 'Back to our night';
  $('#q-next').textContent = nextLabel;

  if (deal) restartAnimation(qCard, 'deal');
}

qCard.addEventListener('click', () => qCard.classList.toggle('flipped'));

$('#q-next').addEventListener('click', () => {
  const round = ROUNDS[state.round];
  const i = state.cards[state.round];
  if (i < round.questions.length - 1) {
    state.cards[state.round] = i + 1;
  } else if (state.round < ROUNDS.length - 1) {
    state.round += 1;
    state.cards[state.round] = 0;
  } else {
    location.hash = 'hub';
    return;
  }
  save();
  renderCard(true);
});

$('#q-prev').addEventListener('click', () => {
  if (state.cards[state.round] === 0) return;
  state.cards[state.round] -= 1;
  save();
  renderCard(true);
});

for (const btn of $$('.round')) {
  btn.addEventListener('click', () => {
    const r = Number(btn.dataset.round);
    if (r === state.round) return;
    state.round = r;
    save();
    renderCard(true);
  });
}

/* ================= This or that ================= */

const ttA = $('#tt-a');
const ttB = $('#tt-b');
const ttReveal = $('#tt-reveal');
let ttPick = null;

function matchesLabel(n) {
  return n === 1 ? '1 match' : `${n} matches`;
}

function renderPair() {
  if (!Number.isInteger(state.pair) || state.pair < 0) state.pair = 0;
  const done = state.pair >= PAIRS.length;
  $('#tt-game').hidden = done;
  $('#tt-done').hidden = !done;

  if (done) {
    const m = state.matches;
    let verdict = 'Opposites, then. More to learn about each other.';
    if (m >= 11) verdict = 'Basically the same person.';
    else if (m >= 7) verdict = 'A good mix of same and different.';
    $('#tt-summary').textContent = `You matched on ${m} of ${PAIRS.length}. ${verdict}`;
    return;
  }

  const [a, b] = PAIRS[state.pair];
  ttA.textContent = a;
  ttB.textContent = b;
  ttPick = null;
  ttA.setAttribute('aria-pressed', 'false');
  ttB.setAttribute('aria-pressed', 'false');
  ttReveal.disabled = true;
  ttReveal.textContent = 'Pick one first';
  $('#tt-count').textContent = `Pair ${state.pair + 1} of ${PAIRS.length}`;
  $('#tt-matches').textContent = matchesLabel(state.matches);
}

[ttA, ttB].forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    ttPick = idx;
    ttA.setAttribute('aria-pressed', String(idx === 0));
    ttB.setAttribute('aria-pressed', String(idx === 1));
    ttReveal.disabled = false;
    ttReveal.textContent = 'Reveal on 3';
  });
});

function countdown(onDone) {
  let n = 3;
  const num = h('p', { class: 'ov-count tick', 'aria-live': 'assertive' }, '3');
  openOverlay(num);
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

ttReveal.addEventListener('click', () => {
  if (ttPick === null) return;
  const choice = PAIRS[state.pair][ttPick];
  countdown(() => {
    openOverlay(
      h('p', { class: 'ov-small' }, 'You picked'),
      h('p', { class: 'ov-big' }, choice),
      h('p', { class: 'ov-text' }, 'Hold your screen up to the camera.'),
      h('div', { class: 'ov-actions' },
        h('button', { class: 'btn btn-gold', type: 'button', 'data-act': 'match' }, 'We matched'),
        h('button', { class: 'btn btn-ghost', type: 'button', 'data-act': 'miss' }, "We didn't"),
      ),
    );
  });
});

function ttResult(matched) {
  if (matched) {
    state.matches += 1;
    burst(46);
  }
  state.pair += 1;
  save();
  closeOverlay();
  renderPair();
}

$('#tt-again').addEventListener('click', () => {
  state.pair = 0;
  state.matches = 0;
  save();
  renderPair();
});

/* ================= Spin the wheel ================= */

const disc = $('#wheel-disc');
const wheelSvg = $('#wheel-svg');
const spinBtn = $('#wheel-spin');
const SLICE_FILL = ['#c2415f', '#f5c46b', '#4a3278', '#f08fa8'];
const SLICE_INK = ['#fbe9ee', '#2a1745', '#f6ecdf', '#2a1745'];
let wheelRot = 0;
let spinning = false;
let dareShown = false;

function buildWheel() {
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
  wheelSvg.append(svgEl('circle', { r: 97, fill: 'none', stroke: '#f6ecdf', 'stroke-width': 2, opacity: 0.5 }));
}

function nameFor(who) {
  return who === 'me' ? ME : HER;
}

function renderTurns() {
  if (state.turn !== 'me' && state.turn !== 'her') state.turn = 'her';
  for (const btn of $$('.turn')) btn.setAttribute('aria-pressed', String(btn.dataset.who === state.turn));
}

function enterWheel() {
  renderTurns();
  if (!dareShown) {
    $('#dare-who').textContent = `${nameFor(state.turn)} goes first`;
    $('#dare-text').textContent = 'Spin to find out what you have to do.';
  }
}

for (const btn of $$('.turn')) {
  btn.addEventListener('click', () => {
    if (spinning) return;
    state.turn = btn.dataset.who;
    save();
    renderTurns();
  });
}

spinBtn.addEventListener('click', () => {
  if (spinning) return;
  spinning = true;
  spinBtn.disabled = true;
  $('#dare-who').textContent = `${nameFor(state.turn)}'s turn`;
  $('#dare-text').textContent = 'Spinning…';
  wheelRot += 360 * 5 + Math.random() * 360;
  disc.style.transform = `rotate(${wheelRot}deg)`;
});

disc.addEventListener('transitionend', (e) => {
  if (e.propertyName !== 'transform' || !spinning) return;
  spinning = false;
  spinBtn.disabled = false;

  const step = 360 / DARES.length;
  // The pointer sits at the top; find which slice the clockwise rotation brought under it.
  const underPointer = (360 - (wheelRot % 360)) % 360;
  const idx = Math.floor(underPointer / step) % DARES.length;

  const who = state.turn;
  const other = who === 'me' ? HER : ME;
  $('#dare-who').textContent = `${nameFor(who)}'s turn`;
  $('#dare-text').textContent = DARES[idx].text(other);
  restartAnimation($('#dare'), 'pop');
  dareShown = true;

  state.turn = who === 'me' ? 'her' : 'me';
  save();
  renderTurns();
});

/* ================= Draw each other ================= */

const pad = $('#pad');
const padWrap = $('#pad-wrap');
const pctx = pad.getContext('2d');
const padTimer = $('#pad-timer');
const drawStart = $('#draw-start');
const PAPER = '#f6ecdf';
const DRAW_SECONDS = 60;
let padW = 0;
let padH = 0;
let ink = '#2a1745';
let brush = 4;
let drawing = false;
let lastPt = null;
let timerId = 0;
let timeLeft = DRAW_SECONDS;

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

$('#draw-clear').addEventListener('click', () => {
  pctx.fillStyle = PAPER;
  pctx.fillRect(0, 0, padW, padH);
});

function formatTime(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function resetTimer() {
  clearInterval(timerId);
  timerId = 0;
  timeLeft = DRAW_SECONDS;
  padTimer.textContent = formatTime(timeLeft);
  padTimer.classList.remove('urgent');
  drawStart.textContent = 'Start timer';
}

drawStart.addEventListener('click', () => {
  resetTimer();
  drawStart.textContent = 'Restart timer';
  timerId = setInterval(() => {
    timeLeft -= 1;
    padTimer.textContent = formatTime(timeLeft);
    padTimer.classList.toggle('urgent', timeLeft <= 10);
    if (timeLeft <= 0) {
      resetTimer();
      padTimer.textContent = '0:00';
      openOverlay(
        h('p', { class: 'ov-big' }, 'Pens down'),
        h('p', { class: 'ov-text' }, 'Hold your drawing up to the camera. Who drew who better?'),
        h('div', { class: 'ov-actions' }, h('button', { class: 'btn btn-gold', type: 'button', 'data-act': 'close' }, 'Show the drawing')),
      );
    }
  }, 1000);
});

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
  requestAnimationFrame(sizePad);
}

function leaveDraw() {
  resetTimer();
}

/* ================= The last question ================= */

const plansEl = $('#plans');
const finNext = $('#fin-next');
const ynZone = $('#yn-zone');
const yesBtn = $('#btn-yes');
const noBtn = $('#btn-no');
let noTries = 0;
let lastDodgeAt = 0;

function chosenPlan() {
  return validIndex(state.plan, PLANS.length) ? PLANS[state.plan] : null;
}

function renderPlans() {
  plansEl.replaceChildren(
    ...PLANS.map((p, i) => {
      const btn = h('button', { class: 'plan', type: 'button', role: 'radio', 'aria-checked': String(state.plan === i) },
        h('span', { class: 'plan-icon', 'aria-hidden': 'true' }, p.icon),
        h('span', {}, p.text),
      );
      btn.addEventListener('click', () => {
        state.plan = i;
        save();
        for (const b of $$('.plan', plansEl)) b.setAttribute('aria-checked', String(b === btn));
        finNext.disabled = false;
        finNext.textContent = 'That one';
      });
      return btn;
    }),
  );
  const has = chosenPlan() !== null;
  finNext.disabled = !has;
  finNext.textContent = has ? 'That one' : 'Pick one first';
}

function resetNo() {
  noTries = 0;
  noBtn.textContent = NO_LINES[0];
  noBtn.style.left = '';
  noBtn.style.top = '';
  noBtn.style.right = '';
  yesBtn.style.setProperty('--grow', '1');
}

function showFinaleStep(step) {
  $('#fin-pick').hidden = step !== 'pick';
  $('#fin-ask').hidden = step !== 'ask';
  $('#fin-yes').hidden = step !== 'yes';

  const plan = chosenPlan();
  if (step === 'pick') renderPlans();
  if (step === 'ask') {
    resetNo();
    $('#fin-plan').textContent = plan ? `${plan.icon} ${plan.text}` : '';
  }
  if (step === 'yes') {
    $('#fin-plan-2').textContent = plan ? `${plan.icon} ${plan.text}` : '';
    const message = plan ? `It's a date ✨ Next time: ${plan.text}` : "It's a date ✨";
    $('#fin-share').href = `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  const heading = $(`#fin-${step} h2`);
  if (heading) heading.focus({ preventScroll: true });
}

function enterFinale() {
  showFinaleStep(state.yes ? 'yes' : 'pick');
}

finNext.addEventListener('click', () => {
  if (chosenPlan() === null) return;
  showFinaleStep('ask');
});

$('#fin-change').addEventListener('click', () => showFinaleStep('pick'));

function dodge(e) {
  e.preventDefault();
  lastDodgeAt = performance.now();
  noTries += 1;
  noBtn.textContent = NO_LINES[Math.min(noTries, NO_LINES.length - 1)];
  yesBtn.style.setProperty('--grow', String(1 + Math.min(noTries, 6) * 0.1));

  const zone = ynZone.getBoundingClientRect();
  const nb = noBtn.getBoundingClientRect();
  const yb = yesBtn.getBoundingClientRect();
  const maxX = Math.max(0, zone.width - nb.width);
  const maxY = Math.max(0, zone.height - nb.height);
  const gap = 14;
  const clearOfYes = (x, y) => {
    const left = zone.left + x;
    const top = zone.top + y;
    return left > yb.right + gap || left + nb.width < yb.left - gap || top > yb.bottom + gap || top + nb.height < yb.top - gap;
  };
  const farFromHere = (x, y) => Math.hypot(zone.left + x - nb.left, zone.top + y - nb.top) > 80;

  let spot = null;
  for (let k = 0; k < 40 && spot === null; k += 1) {
    const x = Math.random() * maxX;
    const y = Math.random() * maxY;
    if (clearOfYes(x, y) && farFromHere(x, y)) spot = { x, y };
  }
  if (spot === null) {
    const corners = [{ x: 0, y: 0 }, { x: maxX, y: 0 }, { x: 0, y: maxY }, { x: maxX, y: maxY }];
    spot = corners
      .filter((c) => clearOfYes(c.x, c.y))
      .sort((a, b) => Math.hypot(zone.left + b.x - nb.left, zone.top + b.y - nb.top) - Math.hypot(zone.left + a.x - nb.left, zone.top + a.y - nb.top))[0] || corners[3];
  }

  noBtn.style.right = 'auto';
  noBtn.style.left = `${spot.x}px`;
  noBtn.style.top = `${spot.y}px`;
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
  state.yes = true;
  save();
  showFinaleStep('yes');
  burst(150);
});

/* ================= Heart bursts ================= */

const heartsCanvas = $('#hearts');
const hctx = heartsCanvas.getContext('2d');
const HEART_COLORS = ['#f08fa8', '#c2415f', '#f5c46b', '#f6ecdf'];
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
  heartsCanvas.width = Math.round(window.innerWidth * dpr);
  heartsCanvas.height = Math.round(window.innerHeight * dpr);
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);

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
    hctx.save();
    const age = p.life / p.max;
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
    sctx.fillStyle = s.warm ? '#f5c46b' : '#f6ecdf';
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

const ENTER = {
  intro: enterIntro,
  hub: renderHub,
  questions: () => renderCard(false),
  thisthat: renderPair,
  wheel: enterWheel,
  draw: enterDraw,
  finale: enterFinale,
};

buildWheel();
sizeSky();
startSky();
window.addEventListener('hashchange', route);
route();
