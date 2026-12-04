'use strict';

/*
  Three turn-taking games: four in a row, tic-tac-toe, dots and boxes.
  Every bit of game state lives in the room under the game's id; the screen is drawn purely
  from it. A move reads the current state, computes the next one and writes it once. Scores are
  computed inside that write, so two phones writing the same thing can never double count.
*/
(() => {
  const { room, h, svgEl, burst, registerGame } = window.OurNight || {};
  if (!room || !h || !svgEl || !burst || !registerGame) {
    console.error('boards.js: window.OurNight is missing or incomplete, games not registered.');
    return;
  }

  const other = (role) => (role === 'layth' ? 'yara' : 'layth');
  const cap = (role) => room.name(role);

  /* ---------- shared game shell ---------- */

  // A new game: first ever is Yara's start; afterwards the starter alternates and scores carry over.
  function gameHeader(prev) {
    if (!prev) return { starter: 'yara', turn: 'yara', score: { layth: 0, yara: 0 }, game: 1 };
    const starter = other(prev.starter);
    return { starter, turn: starter, score: { layth: prev.score.layth, yara: prev.score.yara }, game: prev.game + 1 };
  }

  function validHeader(s) {
    return (
      s !== null &&
      typeof s === 'object' &&
      (s.turn === 'layth' || s.turn === 'yara') &&
      (s.starter === 'layth' || s.starter === 'yara') &&
      Number.isInteger(s.game) &&
      s.score !== null &&
      typeof s.score === 'object' &&
      Number.isInteger(s.score.layth) &&
      Number.isInteger(s.score.yara)
    );
  }

  function resultText(s) {
    if (s.winner === 'draw') return 'A draw. You two are perfectly matched.';
    if (s.winner === room.me) return `You win! ${cap(other(room.me))} will be asking for a rematch.`;
    return `${cap(s.winner)} wins this one. You made it close.`;
  }

  function defineGame(id, spec) {
    const body = document.getElementById(`${id}-body`);
    if (!body) {
      console.error(`boards.js: #${id}-body not found`);
      return;
    }

    const scoreEls = {};
    const scoreWraps = {};
    const scorebar = h('div', { class: 'scorebar' });
    for (const role of ['layth', 'yara']) {
      const num = h('b', {}, '0');
      const wrap = h('span', { class: `score score-${role}` }, h('span', { class: 'score-name' }, cap(role)), num);
      scoreEls[role] = num;
      scoreWraps[role] = wrap;
    }
    const turnNote = h('span', { class: 'turn-note', 'aria-live': 'polite' });
    scorebar.append(scoreWraps.layth, turnNote, scoreWraps.yara);

    const boardWrap = h('div', { class: `g-board g-${id}` });
    const ui = spec.build(boardWrap, (input) => play(input));

    const resultText_ = h('p', { class: 'g-result-text' });
    const again = h('button', { type: 'button', class: 'btn btn-gold btn-wide' }, 'Play again');
    const result = h('div', { class: 'g-result', hidden: '', 'aria-live': 'polite' }, resultText_, again);
    const wins = h('p', { class: 'g-wins' });
    body.replaceChildren(h('div', { class: 'stack g-stack' }, scorebar, boardWrap, result, wins));

    let active = false;
    let celebrated = 0;
    let rendered = null;
    let warned = false;

    function current() {
      const s = room.get(id);
      if (s === undefined) return spec.fresh(null);
      if (!spec.valid(s)) {
        if (!warned) console.error(`boards.js: stored ${id} state is malformed, showing a fresh game`, s);
        warned = true;
        return spec.fresh(null);
      }
      return s;
    }

    function play(input) {
      const s = current();
      if (s.winner || s.turn !== room.me) return;
      const next = spec.move(s, input, room.me);
      if (next) room.set(id, next);
    }

    again.addEventListener('click', () => {
      const s = current();
      if (!s.winner) return; // already restarted from the other phone
      room.set(id, spec.fresh(s));
    });

    function render() {
      const s = current();
      const scores = spec.scores(s);
      scoreEls.layth.textContent = String(scores.layth);
      scoreEls.yara.textContent = String(scores.yara);
      const mine = !s.winner && s.turn === room.me;
      for (const role of ['layth', 'yara']) {
        scoreWraps[role].classList.toggle('is-turn', !s.winner && s.turn === role);
      }
      if (s.winner === 'draw') turnNote.textContent = 'A draw';
      else if (s.winner) turnNote.textContent = s.winner === room.me ? 'You win!' : `${cap(s.winner)} wins!`;
      else turnNote.textContent = mine ? 'Your turn' : `${cap(s.turn)}'s turn`;

      boardWrap.classList.toggle('is-mine', mine);
      boardWrap.classList.toggle('is-over', Boolean(s.winner));
      const prev = rendered && rendered.game === s.game ? rendered : null;
      ui.update(s, prev, mine);
      rendered = s;

      result.hidden = !s.winner;
      if (s.winner) {
        resultText_.textContent = resultText(s);
        again.textContent = `Play again, ${cap(other(s.starter))} starts`;
      }
      wins.textContent = spec.showWins ? `Games won: ${cap('layth')} ${s.score.layth}, ${cap('yara')} ${s.score.yara}` : '';
      wins.hidden = !spec.showWins;

      if (!s.winner) celebrated = 0;
      else if (active && celebrated !== s.game) {
        celebrated = s.game;
        if (s.winner !== 'draw') burst(90);
      }
    }

    room.watch(id, render);
    registerGame(id, {
      enter() {
        active = true;
        const s = current();
        if (s.winner) celebrated = s.game; // a finished game seen later is not celebrated again
        render();
      },
      leave() {
        active = false;
      },
    });
    render();
  }

  /* ---------- four in a row ---------- */

  const COLS = 7;
  const ROWS = 6;

  function fourRun(board, idx, role) {
    const r0 = Math.floor(idx / COLS);
    const c0 = idx % COLS;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const run = [idx];
      for (const sign of [1, -1]) {
        let r = r0 + dr * sign;
        let c = c0 + dc * sign;
        while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === role) {
          run.push(r * COLS + c);
          r += dr * sign;
          c += dc * sign;
        }
      }
      if (run.length >= 4) return run.sort((a, b) => a - b);
    }
    return null;
  }

  defineGame('four', {
    fresh(prev) {
      return { board: Array(COLS * ROWS).fill(null), winner: null, line: null, ...gameHeader(prev) };
    },
    valid(s) {
      return validHeader(s) && Array.isArray(s.board) && s.board.length === COLS * ROWS;
    },
    scores: (s) => s.score,
    showWins: false,
    move(s, { col }, me) {
      let row = -1;
      for (let r = ROWS - 1; r >= 0; r -= 1) {
        if (s.board[r * COLS + col] === null) {
          row = r;
          break;
        }
      }
      if (row < 0) return null;
      const idx = row * COLS + col;
      const board = s.board.slice();
      board[idx] = me;
      const next = { ...s, board, score: { ...s.score } };
      const line = fourRun(board, idx, me);
      if (line) {
        next.winner = me;
        next.line = line;
        next.score[me] += 1;
      } else if (board.every((v) => v !== null)) {
        next.winner = 'draw';
        next.line = null;
      } else {
        next.turn = other(me);
      }
      return next;
    },
    build(wrap, play) {
      const cells = [];
      const cols = [];
      for (let c = 0; c < COLS; c += 1) {
        const btn = h('button', { type: 'button', class: 'four-col', 'aria-label': `Drop a disc in column ${c + 1}` });
        for (let r = 0; r < ROWS; r += 1) {
          const cell = h('div', { class: 'four-cell' });
          cells[r * COLS + c] = cell;
          btn.append(cell);
        }
        btn.addEventListener('click', () => play({ col: c }));
        cols.push(btn);
        wrap.append(btn);
      }
      return {
        update(s, prev, mine) {
          const win = new Set(s.line || []);
          cells.forEach((cell, i) => {
            const v = s.board[i];
            let disc = cell.firstElementChild;
            if (!v) {
              if (disc) disc.remove();
            } else {
              if (!disc || disc.dataset.owner !== v) {
                if (disc) disc.remove();
                disc = h('div', { class: `disc disc-${v}`, 'data-owner': v });
                if (prev && prev.board[i] === null) {
                  disc.style.setProperty('--rows', String(Math.floor(i / COLS) + 1));
                  disc.classList.add('drop');
                }
                cell.append(disc);
              }
            }
            cell.classList.toggle('win', win.has(i));
          });
          cols.forEach((btn, c) => {
            const full = s.board[c] !== null;
            btn.setAttribute('aria-disabled', String(!mine || full));
            btn.classList.toggle('is-full', full);
          });
        },
      };
    },
  });

  /* ---------- tic-tac-toe ---------- */

  const TTT_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  function tttMark(role) {
    const svg = svgEl('svg', { viewBox: '0 0 100 100', class: `mark mark-${role}`, 'aria-hidden': 'true' });
    if (role === 'layth') {
      svg.append(
        svgEl('path', { d: 'M24 24 L76 76', pathLength: 1 }),
        svgEl('path', { d: 'M76 24 L24 76', pathLength: 1 }),
      );
    } else {
      svg.append(svgEl('circle', { cx: 50, cy: 50, r: 28, pathLength: 1 }));
    }
    return svg;
  }

  defineGame('ttt', {
    fresh(prev) {
      return { board: Array(9).fill(null), winner: null, line: null, ...gameHeader(prev) };
    },
    valid(s) {
      return validHeader(s) && Array.isArray(s.board) && s.board.length === 9;
    },
    scores: (s) => s.score,
    showWins: false,
    move(s, { cell }, me) {
      if (s.board[cell] !== null) return null;
      const board = s.board.slice();
      board[cell] = me;
      const next = { ...s, board, score: { ...s.score } };
      const line = TTT_LINES.find((l) => l.every((i) => board[i] === me));
      if (line) {
        next.winner = me;
        next.line = line;
        next.score[me] += 1;
      } else if (board.every((v) => v !== null)) {
        next.winner = 'draw';
        next.line = null;
      } else {
        next.turn = other(me);
      }
      return next;
    },
    build(wrap, play) {
      const btns = [];
      for (let i = 0; i < 9; i += 1) {
        const btn = h('button', { type: 'button', class: 'ttt-cell' });
        btn.addEventListener('click', () => play({ cell: i }));
        btns.push(btn);
        wrap.append(btn);
      }
      return {
        update(s, prev, mine) {
          const win = new Set(s.line || []);
          btns.forEach((btn, i) => {
            const v = s.board[i];
            let mark = btn.firstElementChild;
            if (!v) {
              if (mark) mark.remove();
            } else if (!mark || !mark.classList.contains(`mark-${v}`)) {
              if (mark) mark.remove();
              mark = tttMark(v);
              if (prev && prev.board[i] === null) mark.classList.add('fresh');
              btn.append(mark);
            }
            btn.classList.toggle('win', win.has(i));
            btn.setAttribute('aria-disabled', String(!mine || v !== null));
            btn.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${v ? cap(v) : 'empty'}`);
          });
        },
      };
    },
  });

  /* ---------- dots and boxes ---------- */

  const N = 4; // boxes per side
  const GAP = 60;
  const PAD = 30;
  const VIEW = N * GAP + PAD * 2;

  function boxSides(r, c) {
    return { top: ['h', r * N + c], bottom: ['h', (r + 1) * N + c], left: ['v', r * (N + 1) + c], right: ['v', r * (N + 1) + c + 1] };
  }

  function boxDone(s, lines, r, c) {
    return Object.values(boxSides(r, c)).every(([t, i]) => lines[t][i] !== null);
  }

  defineGame('dots', {
    fresh(prev) {
      return {
        h: Array(N * (N + 1)).fill(null),
        v: Array(N * (N + 1)).fill(null),
        boxes: Array(N * N).fill(null),
        last: null,
        winner: null,
        ...gameHeader(prev),
      };
    },
    valid(s) {
      const len = N * (N + 1);
      return validHeader(s) && Array.isArray(s.h) && s.h.length === len && Array.isArray(s.v) && s.v.length === len && Array.isArray(s.boxes) && s.boxes.length === N * N;
    },
    scores(s) {
      return { layth: s.boxes.filter((b) => b === 'layth').length, yara: s.boxes.filter((b) => b === 'yara').length };
    },
    showWins: true,
    move(s, { t, i }, me) {
      if (s[t][i] !== null) return null;
      const lines = { h: s.h.slice(), v: s.v.slice() };
      lines[t][i] = me;
      const boxes = s.boxes.slice();
      const touching = t === 'h'
        ? [[Math.floor(i / N) - 1, i % N], [Math.floor(i / N), i % N]]
        : [[Math.floor(i / (N + 1)), (i % (N + 1)) - 1], [Math.floor(i / (N + 1)), i % (N + 1)]];
      let claimed = 0;
      for (const [r, c] of touching) {
        if (r < 0 || r >= N || c < 0 || c >= N) continue;
        if (boxes[r * N + c] === null && boxDone(s, lines, r, c)) {
          boxes[r * N + c] = me;
          claimed += 1;
        }
      }
      const next = { ...s, ...lines, boxes, last: { t, i }, score: { ...s.score } };
      if (boxes.every((b) => b !== null)) {
        const l = boxes.filter((b) => b === 'layth').length;
        const y = boxes.length - l;
        next.winner = l === y ? 'draw' : l > y ? 'layth' : 'yara';
        if (next.winner !== 'draw') next.score[next.winner] += 1;
      } else if (claimed === 0) {
        next.turn = other(me);
      }
      return next;
    },
    build(wrap, play) {
      const svg = svgEl('svg', { viewBox: `0 0 ${VIEW} ${VIEW}`, class: 'dots-svg', role: 'group', 'aria-label': 'Dots and boxes board' });
      const boxEls = [];
      for (let r = 0; r < N; r += 1) {
        for (let c = 0; c < N; c += 1) {
          const x = PAD + c * GAP;
          const y = PAD + r * GAP;
          const rect = svgEl('rect', { x: x + 5, y: y + 5, width: GAP - 10, height: GAP - 10, rx: 8, class: 'dbox' });
          const text = svgEl('text', { x: x + GAP / 2, y: y + GAP / 2 + 1, class: 'dbox-letter' });
          svg.append(rect, text);
          boxEls.push({ rect, text });
        }
      }
      const lineEls = { h: [], v: [] };
      const addLine = (t, i, x1, y1, x2, y2) => {
        const seg = svgEl('line', { x1, y1, x2, y2, class: 'seg' });
        const hit = t === 'h'
          ? svgEl('rect', { x: x1 + 10, y: y1 - 17, width: GAP - 20, height: 34, class: 'hit' })
          : svgEl('rect', { x: x1 - 17, y: y1 + 10, width: 34, height: GAP - 20, class: 'hit' });
        const g = svgEl('g', { class: 'dline', role: 'button', tabindex: 0 });
        g.append(seg, hit);
        const fire = () => play({ t, i });
        g.addEventListener('click', fire);
        g.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fire();
          }
        });
        svg.append(g);
        lineEls[t][i] = g;
      };
      for (let r = 0; r <= N; r += 1) {
        for (let c = 0; c < N; c += 1) {
          addLine('h', r * N + c, PAD + c * GAP, PAD + r * GAP, PAD + (c + 1) * GAP, PAD + r * GAP);
        }
      }
      for (let r = 0; r < N; r += 1) {
        for (let c = 0; c <= N; c += 1) {
          addLine('v', r * (N + 1) + c, PAD + c * GAP, PAD + r * GAP, PAD + c * GAP, PAD + (r + 1) * GAP);
        }
      }
      for (let r = 0; r <= N; r += 1) {
        for (let c = 0; c <= N; c += 1) {
          svg.append(svgEl('circle', { cx: PAD + c * GAP, cy: PAD + r * GAP, r: 6, class: 'ddot' }));
        }
      }
      wrap.append(svg);

      const label = (t, i) => {
        const row = t === 'h' ? Math.floor(i / N) + 1 : Math.floor(i / (N + 1)) + 1;
        const col = t === 'h' ? (i % N) + 1 : (i % (N + 1)) + 1;
        return `${t === 'h' ? 'Horizontal' : 'Vertical'} line, row ${row}, column ${col}`;
      };

      return {
        update(s, prev, mine) {
          for (const t of ['h', 'v']) {
            s[t].forEach((owner, i) => {
              const g = lineEls[t][i];
              g.setAttribute('class', `dline ${owner ? `drawn drawn-${owner}` : 'free'}${s.last && s.last.t === t && s.last.i === i ? ' last' : ''}`);
              g.setAttribute('aria-label', `${label(t, i)}${owner ? `, drawn by ${cap(owner)}` : ''}`);
              g.setAttribute('aria-disabled', String(Boolean(owner) || !mine));
              g.setAttribute('tabindex', owner ? '-1' : '0');
            });
          }
          s.boxes.forEach((owner, i) => {
            const { rect, text } = boxEls[i];
            rect.setAttribute('class', owner ? `dbox owned-${owner}${prev && prev.boxes[i] === null ? ' fresh' : ''}` : 'dbox');
            text.textContent = owner ? cap(owner)[0] : '';
          });
        },
      };
    },
  });
})();
