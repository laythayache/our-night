'use strict';

/*
  Two duels sharing one file: rock paper scissors (rps) and Mind sync (mind).
  All state lives in the room; every render is rebuilt from it. The only local memory is
  "which round did I already reveal", so the countdown runs once per round per phone.
*/
(() => {
  const { room, h, svgEl, burst, openOverlay, closeOverlay, restartAnimation, registerGame } = window.OurNight;
  const ROLES = ['layth', 'yara'];
  const WINS_NEEDED = 3;
  const COUNT_STEP_MS = 800;

  const text = (tag, cls, str) => {
    const el = h(tag, cls ? { class: cls } : {});
    el.textContent = str;
    return el;
  };
  const button = (cls, label, onClick) => {
    const b = h('button', { type: 'button', class: cls });
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };
  const isCount = (n) => Number.isInteger(n) && n >= 0;

  /* A 3-2-1 in the shared overlay. Returns a cancel function. */
  function countdown(label, done) {
    const small = text('p', 'ov-small', label);
    const count = text('p', 'ov-count', '3');
    openOverlay(small, count);
    restartAnimation(count, 'tick');
    let n = 3;
    const timer = setInterval(() => {
      n -= 1;
      if (n === 0) {
        clearInterval(timer);
        done();
        return;
      }
      count.textContent = String(n);
      restartAnimation(count, 'tick');
    }, COUNT_STEP_MS);
    return () => clearInterval(timer);
  }

  /* Both players' reveals side by side, used inside the overlay and the page. */
  function faceOff(items) {
    return h(
      'div',
      { class: 'duel-faceoff' },
      ...items.map(({ role, node, caption, win }) =>
        h(
          'div',
          { class: `duel-side duel-side-${role}${win ? ' is-win' : ''}` },
          text('span', 'duel-side-name', room.name(role)),
          node,
          text('span', 'duel-side-cap', caption)
        )
      )
    );
  }

  /* ================= Rock paper scissors ================= */

  const PICKS = ['rock', 'paper', 'scissors'];
  const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  const HOW = { rock: 'Rock blunts scissors', paper: 'Paper wraps rock', scissors: 'Scissors cut paper' };
  const PICK_LABEL = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };

  function handSvg(kind) {
    const svg = svgEl('svg', { viewBox: '0 0 64 64', class: 'duel-hand-svg', 'aria-hidden': 'true', focusable: 'false' });
    const add = (tag, attrs) => svg.append(svgEl(tag, attrs));
    const face = () => {
      add('circle', { cx: 25, cy: 37, r: 2.4, class: 'hs-dot' });
      add('circle', { cx: 39, cy: 37, r: 2.4, class: 'hs-dot' });
      add('path', { d: 'M28 43q4 4 8 0', class: 'hs-line hs-nofill' });
      add('circle', { cx: 21, cy: 42, r: 3, class: 'hs-cheek' });
      add('circle', { cx: 43, cy: 42, r: 3, class: 'hs-cheek' });
    };
    if (kind === 'rock') {
      add('path', { d: 'M12 38c0-13 9-22 20-22s20 9 20 22c0 10-8 16-20 16S12 48 12 38z', class: 'hs-fill hs-line' });
      add('path', { d: 'M22 22q3-3 6 0M34 20q3-2 6 1', class: 'hs-line hs-nofill' });
      face();
    } else if (kind === 'paper') {
      add('path', { d: 'M15 9h26l9 9v37H15z', class: 'hs-fill hs-line' });
      add('path', { d: 'M41 9v9h9', class: 'hs-line hs-nofill' });
      add('path', { d: 'M21 24h14', class: 'hs-line hs-nofill hs-faint' });
      face();
    } else {
      add('path', { d: 'M30 36L16 8M34 36l14-28', class: 'hs-blade' });
      add('path', { d: 'M30 36L16 8M34 36l14-28', class: 'hs-blade-edge' });
      add('circle', { cx: 23, cy: 48, r: 9, class: 'hs-ring hs-ring-a' });
      add('circle', { cx: 41, cy: 48, r: 9, class: 'hs-ring hs-ring-b' });
      add('circle', { cx: 32, cy: 36, r: 2.6, class: 'hs-dot' });
    }
    return svg;
  }

  function rpsGame() {
    const g = room.get('rps') || {};
    const s = g.score || {};
    return {
      round: isCount(g.round) && g.round > 0 ? g.round : 1,
      match: isCount(g.match) && g.match > 0 ? g.match : 1,
      score: { layth: isCount(s.layth) ? s.layth : 0, yara: isCount(s.yara) ? s.yara : 0 },
    };
  }

  /* A pick only counts for the round and match it was made in. */
  function rpsPick(role, g) {
    const p = room.get(`rps.${role}`);
    return p && p.round === g.round && p.match === g.match && PICKS.includes(p.pick) ? p.pick : null;
  }

  function rpsOutcome(lp, yp) {
    if (lp === yp) return null;
    return BEATS[lp] === yp ? 'layth' : 'yara';
  }

  function rpsMatchWinner(score) {
    return ROLES.find((r) => score[r] >= WINS_NEEDED) || null;
  }

  function rpsAfter(g, lp, yp) {
    const w = rpsOutcome(lp, yp);
    return { w, score: { layth: g.score.layth + (w === 'layth' ? 1 : 0), yara: g.score.yara + (w === 'yara' ? 1 : 0) } };
  }

  const rps = (() => {
    let body = null;
    let active = false;
    let lastRevealKey = null; // round already revealed on this phone
    let revealKey = null; // round being revealed right now
    let phase = 'idle'; // idle | count | shown
    let cancelCount = null;
    let burstMatch = null;

    const keyOf = (g) => `${g.match}:${g.round}`;

    function endReveal() {
      if (cancelCount) cancelCount();
      cancelCount = null;
      if (revealKey !== null) closeOverlay();
      revealKey = null;
      phase = 'idle';
    }

    // The same advance runs on both phones; it is computed from state, so a double press writes one value.
    function advance() {
      const g = rpsGame();
      const lp = rpsPick('layth', g);
      const yp = rpsPick('yara', g);
      if (!lp || !yp) return;
      room.set('rps', { round: g.round + 1, score: rpsAfter(g, lp, yp).score, match: g.match });
    }

    function playAgain() {
      const g = rpsGame();
      if (!rpsMatchWinner(g.score)) return;
      room.set('rps', { round: 1, score: { layth: 0, yara: 0 }, match: g.match + 1 });
    }

    function pick(kind) {
      const g = rpsGame();
      if (rpsMatchWinner(g.score) || (rpsPick('layth', g) && rpsPick('yara', g))) return;
      room.set(`rps.${room.me}`, { round: g.round, match: g.match, pick: kind });
    }

    function resultParts(g, lp, yp) {
      const { w, score } = rpsAfter(g, lp, yp);
      const over = rpsMatchWinner(score);
      const sentence = w ? `${HOW[w === 'layth' ? lp : yp]} — ${room.name(w)} takes the round` : 'Same pick — a draw, so we go again';
      const items = [
        { role: 'layth', node: handSvg(lp), caption: PICK_LABEL[lp], win: w === 'layth' },
        { role: 'yara', node: handSvg(yp), caption: PICK_LABEL[yp], win: w === 'yara' },
      ];
      const headline = w ? `${room.name(w)} wins it` : 'A draw';
      const nextLabel = over ? 'See the result' : w ? 'Next round' : 'Play it again';
      return { items, sentence, headline, nextLabel };
    }

    function showReveal(g, lp, yp) {
      const r = resultParts(g, lp, yp);
      phase = 'shown';
      openOverlay(
        text('p', 'ov-small', `Round ${g.round}`),
        faceOff(r.items),
        text('p', 'ov-big duel-headline', r.headline),
        text('p', 'ov-text', r.sentence),
        h('div', { class: 'ov-actions' }, button('btn btn-gold btn-wide', r.nextLabel, advance))
      );
      render();
    }

    function startReveal(g, lp, yp) {
      lastRevealKey = keyOf(g);
      revealKey = lastRevealKey;
      phase = 'count';
      cancelCount = countdown('Both picked', () => {
        cancelCount = null;
        showReveal(g, lp, yp);
      });
    }

    function render() {
      if (!active || !body) return;
      const g = rpsGame();
      const key = keyOf(g);
      const lp = rpsPick('layth', g);
      const yp = rpsPick('yara', g);
      const both = Boolean(lp && yp);
      const winner = rpsMatchWinner(g.score);

      if (revealKey !== null && revealKey !== key) endReveal();
      if (both && !winner && key !== lastRevealKey) startReveal(g, lp, yp);

      const mine = rpsPick(room.me, g);
      const theirs = rpsPick(room.other, g);
      const revealing = revealKey === key && phase === 'count';
      const frag = [];

      const note = winner
        ? 'Match over'
        : revealing
          ? 'Here we go'
          : both
            ? `Round ${g.round}`
            : mine
              ? `${room.name(room.other)} is choosing…`
              : `Round ${g.round} · Pick one`;
      frag.push(
        h(
          'div',
          { class: 'scorebar' },
          h('span', { class: 'score score-layth' }, text('span', 'score-name', room.name('layth')), text('b', '', String(g.score.layth))),
          text('span', 'turn-note', note),
          h('span', { class: 'score score-yara' }, text('span', 'score-name', room.name('yara')), text('b', '', String(g.score.yara)))
        )
      );

      if (winner) {
        frag.push(
          h(
            'div',
            { class: `duel-panel duel-win duel-win-${winner}` },
            text('p', 'duel-kicker', winner === room.me ? 'You did it' : 'So close'),
            text('h3', 'duel-bigword', `${room.name(winner)} wins the match`),
            text('p', 'duel-sub', `${g.score[winner]} to ${g.score[winner === 'layth' ? 'yara' : 'layth']} — best of five`),
            button('btn btn-gold btn-wide', 'Play again', playAgain)
          )
        );
        if (burstMatch !== g.match) {
          burstMatch = g.match;
          burst(90);
        }
      } else if (both && !revealing) {
        const r = resultParts(g, lp, yp);
        frag.push(
          h(
            'div',
            { class: 'duel-panel' },
            faceOff(r.items),
            text('p', 'duel-sub', r.sentence),
            button('btn btn-gold btn-wide', r.nextLabel, advance)
          )
        );
      } else {
        const locked = both;
        const row = h('div', { class: `duel-hands me-${room.me}`, role: 'group', 'aria-label': 'Choose rock, paper or scissors' });
        for (const kind of PICKS) {
          const b = h('button', {
            type: 'button',
            class: `duel-hand${mine === kind ? ' is-mine' : ''}`,
            'aria-pressed': mine === kind ? 'true' : 'false',
          });
          b.append(handSvg(kind), text('span', 'duel-hand-label', PICK_LABEL[kind]));
          b.disabled = locked;
          b.addEventListener('click', () => pick(kind));
          row.append(b);
        }
        frag.push(row);
        const status = revealing
          ? 'Get ready…'
          : mine
            ? theirs
              ? 'Both picked'
              : `${room.name(room.other)} is choosing…`
            : theirs
              ? `${room.name(room.other)} has picked. Your turn`
              : 'Pick in secret. Nobody peeks';
        frag.push(text('p', 'duel-status', status));
        frag.push(text('p', 'duel-hint', mine ? 'You can still change your mind until both have picked.' : 'First to three round wins.'));
      }
      body.replaceChildren(...frag);
    }

    return {
      enter() {
        body = document.getElementById('rps-body');
        if (!body) {
          console.error('rps-body is missing from the page');
          return;
        }
        active = true;
        render();
      },
      leave() {
        active = false;
        endReveal();
      },
      render,
    };
  })();

  /* ================= Mind sync ================= */

  const MAX_WORD = 30;

  /* Case, accents, punctuation and spaces do not count; neither does a plain plural "s". */
  function normWord(w) {
    let s = w
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, '');
    if (s.length > 3 && s.endsWith('s')) s = s.slice(0, -1);
    return s;
  }
  const sameWord = (a, b) => {
    const x = normWord(a);
    return x !== '' && x === normWord(b);
  };

  function mindGame() {
    const g = room.get('mind') || {};
    return {
      round: isCount(g.round) && g.round > 0 ? g.round : 1,
      game: isCount(g.game) && g.game > 0 ? g.game : 1,
      history: Array.isArray(g.history) ? g.history.filter((p) => p && typeof p.layth === 'string' && typeof p.yara === 'string') : [],
      synced: isCount(g.synced) && g.synced > 0 ? g.synced : null,
    };
  }

  function mindWord(role, g) {
    const w = room.get(`mind.${role}`);
    return w && w.round === g.round && w.game === g.game && typeof w.word === 'string' && w.word.trim() !== '' ? w.word.trim() : null;
  }

  const mind = (() => {
    let body = null;
    let active = false;
    let lastRevealKey = null;
    let revealKey = null;
    let phase = 'idle';
    let cancelCount = null;
    let burstGame = null;
    let inputKey = null; // which round the input box currently belongs to
    let ui = null;

    const keyOf = (g) => `${g.game}:${g.round}`;

    function endReveal() {
      if (cancelCount) cancelCount();
      cancelCount = null;
      if (revealKey !== null) closeOverlay();
      revealKey = null;
      phase = 'idle';
    }

    function advance(matched) {
      const g = mindGame();
      const lw = mindWord('layth', g);
      const yw = mindWord('yara', g);
      if (!lw || !yw) return;
      // Cut back to this round's slot before adding, so a double press writes the same history.
      const history = g.history.slice(0, g.round - 1).concat([{ layth: lw, yara: yw }]);
      room.set('mind', { round: matched ? g.round : g.round + 1, history, game: g.game, synced: matched ? g.round : null });
    }

    function playAgain() {
      const g = mindGame();
      if (!g.synced) return;
      room.set('mind', { round: 1, history: [], game: g.game + 1, synced: null });
    }

    function submit() {
      const word = ui.input.value.trim().slice(0, MAX_WORD);
      if (!word) {
        ui.input.focus();
        return;
      }
      const g = mindGame();
      room.set(`mind.${room.me}`, { round: g.round, game: g.game, word });
    }

    function change() {
      const g = mindGame();
      const word = mindWord(room.me, g);
      if (!word || mindWord(room.other, g)) return;
      ui.input.value = word;
      room.set(`mind.${room.me}`, null);
      ui.input.focus();
    }

    function showReveal(g, lw, yw) {
      const matched = sameWord(lw, yw);
      phase = 'shown';
      const items = [
        { role: 'layth', node: text('span', 'duel-word', lw), caption: '', win: matched },
        { role: 'yara', node: text('span', 'duel-word', yw), caption: '', win: matched },
      ];
      openOverlay(
        text('p', 'ov-small', `Round ${g.round}`),
        faceOff(items),
        text('p', 'ov-big duel-headline', matched ? 'In sync!' : 'Not yet'),
        text(
          'p',
          'ov-text',
          matched ? `You both thought of the same thing. ${g.round === 1 ? 'First try!' : `${g.round} rounds, together.`}` : "You're getting closer. Let's find the bridge between them."
        ),
        h('div', { class: 'ov-actions' }, button('btn btn-gold btn-wide', matched ? 'Celebrate' : 'Next round', () => advance(matched)))
      );
      render();
    }

    function startReveal(g, lw, yw) {
      lastRevealKey = keyOf(g);
      revealKey = lastRevealKey;
      phase = 'count';
      cancelCount = countdown('Both words are in', () => {
        cancelCount = null;
        showReveal(g, lw, yw);
      });
    }

    function build() {
      const input = h('input', {
        class: 'duel-input',
        type: 'text',
        maxlength: String(MAX_WORD),
        autocapitalize: 'off',
        autocorrect: 'off',
        autocomplete: 'off',
        spellcheck: 'false',
        enterkeyhint: 'send',
        'aria-label': 'Your word',
        placeholder: 'Type a word…',
      });
      const lock = h('button', { type: 'submit', class: 'btn btn-gold' });
      lock.textContent = 'Lock it in';
      const form = h('form', { class: 'duel-form', novalidate: '' }, input, lock);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        submit();
      });
      const chip = text('span', 'duel-chip', '');
      const prompt = h('p', { class: 'duel-prompt' });
      const mineWord = text('strong', 'duel-mine-word', '');
      const changeBtn = button('btn btn-ghost btn-small', 'Change word', change);
      const mineBox = h('div', { class: 'duel-mine' }, text('span', 'duel-mine-label', 'Your word'), mineWord, changeBtn);
      const status = h('p', { class: 'duel-status', 'aria-live': 'polite' });
      const win = h('div', { class: 'duel-panel duel-win' });
      const trailTitle = text('p', 'duel-trail-title', 'Your journey so far');
      const trail = h('ol', { class: 'duel-trail' });
      const write = h('div', { class: 'duel-write' }, chip, prompt, form, mineBox, status);
      body.replaceChildren(write, win, trailTitle, trail);
      ui = { input, lock, form, chip, prompt, mineWord, changeBtn, mineBox, status, win, write, trailTitle, trail };
    }

    function promptNodes(g) {
      const last = g.history[g.round - 2];
      if (!last) return [document.createTextNode('Think of any word. Keep it secret, then lock it in.')];
      return [
        document.createTextNode('Now think of one word that connects '),
        text('em', '', `‘${last.layth}’`),
        document.createTextNode(' and '),
        text('em', '', `‘${last.yara}’`),
      ];
    }

    function renderTrail(g, rows) {
      ui.trail.replaceChildren(
        ...rows.map((p, i) =>
          h(
            'li',
            { class: 'duel-trail-row' },
            text('span', 'duel-trail-n', String(i + 1)),
            text('span', 'duel-trail-w duel-trail-layth', p.layth),
            text('span', 'duel-trail-amp', '·'),
            text('span', 'duel-trail-w duel-trail-yara', p.yara)
          )
        )
      );
      ui.trailTitle.hidden = rows.length === 0;
      ui.trail.hidden = rows.length === 0;
    }

    function render() {
      if (!active || !body) return;
      if (!ui || !body.contains(ui.write)) build();
      const g = mindGame();
      const key = keyOf(g);
      const lw = mindWord('layth', g);
      const yw = mindWord('yara', g);
      const both = Boolean(lw && yw);

      // Syncing keeps the same round number, so the overlay closes on `synced` instead of a key change.
      if (revealKey !== null && (revealKey !== key || g.synced)) endReveal();
      if (both && !g.synced && key !== lastRevealKey) startReveal(g, lw, yw);
      if (inputKey !== key) {
        inputKey = key;
        ui.input.value = '';
      }

      const revealing = revealKey === key && phase === 'count';
      const mine = mindWord(room.me, g);
      const theirs = mindWord(room.other, g);
      const other = room.name(room.other);

      if (g.synced) {
        ui.write.hidden = true;
        ui.win.hidden = false;
        ui.win.replaceChildren(
          text('p', 'duel-kicker', 'Same wavelength'),
          text('h3', 'duel-bigword', `You synced in ${g.synced} ${g.synced === 1 ? 'round' : 'rounds'}!`),
          text('p', 'duel-sub', g.synced === 1 ? 'First try. Spooky.' : 'Two minds, one word, in the end.'),
          button('btn btn-gold btn-wide', 'Play again', playAgain)
        );
        renderTrail(g, g.history);
        if (burstGame !== g.game) {
          burstGame = g.game;
          burst(140);
        }
        return;
      }

      ui.write.hidden = false;
      ui.win.hidden = true;
      ui.chip.textContent = `Round ${g.round}`;
      ui.prompt.replaceChildren(...promptNodes(g));
      const typing = !mine;
      ui.form.hidden = !typing;
      ui.mineBox.hidden = typing;
      ui.lock.textContent = 'Lock it in';
      if (mine) {
        ui.mineWord.textContent = mine;
        ui.changeBtn.hidden = Boolean(theirs) || revealing;
      }
      ui.status.textContent = revealing
        ? 'Here we go…'
        : both
          ? 'Both words are in'
          : mine
            ? `Waiting for ${other}…`
            : theirs
              ? `${other} is ready`
              : `${other} is thinking…`;
      ui.status.classList.toggle('is-ready', Boolean(theirs) && !both);
      renderTrail(g, g.history.slice(0, g.round - 1));
    }

    return {
      enter() {
        body = document.getElementById('mind-body');
        if (!body) {
          console.error('mind-body is missing from the page');
          return;
        }
        active = true;
        ui = null;
        inputKey = null;
        render();
      },
      leave() {
        active = false;
        endReveal();
      },
      render,
    };
  })();

  for (const key of ['rps', 'rps.layth', 'rps.yara']) room.watch(key, () => rps.render());
  for (const key of ['mind', 'mind.layth', 'mind.yara']) room.watch(key, () => mind.render());

  registerGame('rps', { enter: rps.enter, leave: rps.leave });
  registerGame('mind', { enter: mind.enter, leave: mind.leave });
})();
