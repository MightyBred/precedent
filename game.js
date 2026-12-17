(function () {
  'use strict';
  var K = window.Kit, P = window.Puzzle, T = window.Themes;
  var TRIES = 2;

  var game = K.start({
    key: 'precedent',
    name: 'Precedent',
    help: '<p>Every court here follows one hidden rule. The <b>decided cases</b> were all ruled by it.</p>' +
      '<p>Work out the rule, then rule on the five cases on <b>your docket</b>.</p>' +
      '<p>A ✓ means the fact at the top of that column was true. The rule uses one to three of the facts. It may need several at once (AND), accept any one of them (OR), or mix the two, and a fact being <i>absent</i> can count too.</p>' +
      '<p class="muted">Real law will not help you. You get one appeal: your first try tells you how many are right.</p>'
  });
  var state = game.state;
  var p = P.generate(game.day, K.rng, T.length);
  var theme = T[p.theme];
  if (!state.picks || state.picks.length !== 5) state.picks = [null, null, null, null, null];
  if (!state.tries) state.tries = [];

  var app = K.$('app');
  app.appendChild(K.el('h2', { class: 'court', text: theme.court }));

  function head(last) {
    var cells = [K.el('th', { class: 'case', scope: 'col', text: 'Case' })];
    theme.facts.forEach(function (f) { cells.push(K.el('th', { scope: 'col', title: f[1] }, [K.el('span', { text: f[0] })])); });
    cells.push(K.el('th', { class: 'ruling', scope: 'col', text: last }));
    return K.el('thead', {}, [K.el('tr', {}, cells)]);
  }

  function row(c, lastCell) {
    var cells = [K.el('th', { class: 'case', scope: 'row' }, [c.name.split(' v. ')[0] + ' v. ', K.el('br'), c.name.split(' v. ')[1]])];
    theme.facts.forEach(function (f, i) {
      var on = c.facts >> i & 1;
      cells.push(K.el('td', { class: on ? 'yes' : 'no', 'aria-label': on ? f[1] : f[2], title: on ? f[1] : f[2], text: on ? '✓' : '–' }));
    });
    cells.push(K.el('td', { class: 'ruling' }, [lastCell]));
    return K.el('tr', {}, cells);
  }

  function badge(v) { return K.el('span', { class: 'badge ' + (v ? 'v1' : 'v0'), text: theme.verdicts[v ? 0 : 1] }); }

  var grouped = false;
  var groupBtn = K.el('button', { class: 'link', text: 'Group by ruling', onclick: function () { grouped = !grouped; drawDecided(); } });
  app.appendChild(K.el('div', { class: 'bar' }, [K.el('h3', { text: 'Decided cases' }), groupBtn]));
  var decided = K.el('tbody');
  app.appendChild(K.el('table', { id: 'decided' }, [head('Ruling'), decided]));
  function drawDecided() {
    decided.textContent = '';
    var list = p.cases.slice();
    if (grouped) list.sort(function (a, b) { return b.verdict - a.verdict; });
    list.forEach(function (c) { decided.appendChild(row(c, badge(c.verdict))); });
    groupBtn.textContent = grouped ? 'Original order' : 'Group by ruling';
  }

  app.appendChild(K.el('div', { class: 'bar' }, [K.el('h3', { text: 'Your docket' })]));
  var docket = K.el('tbody');
  app.appendChild(K.el('table', { id: 'docket' }, [head('You rule'), docket]));
  var submit = K.el('button', { class: 'btn primary', id: 'submit', onclick: hand });
  var note = K.el('p', { class: 'muted', id: 'note' });
  app.appendChild(K.el('div', { class: 'row' }, [submit]));
  app.appendChild(note);

  function score(picks) {
    return p.docket.filter(function (c, i) { return picks[i] === c.verdict; }).length;
  }

  function cycle(i) {
    if (state.done) return;
    var v = state.picks[i];
    state.picks[i] = v === null ? 1 : v === 1 ? 0 : null;
    K.persist();
    paint();
  }

  function hand() {
    if (state.done || state.picks.indexOf(null) >= 0) return;
    var key = state.picks.join();
    if (state.tries.some(function (t) { return t.join() === key; })) { K.toast('Change at least one ruling before you appeal.'); return; }
    state.tries.push(state.picks.slice());
    var right = score(state.picks);
    if (right === 5) K.finish(true);
    else if (state.tries.length >= TRIES) K.finish(false);
    else K.toast(right + ' of 5 correct. You have one appeal.');
    K.persist();
    paint();
  }

  function paint() {
    docket.textContent = '';
    p.docket.forEach(function (c, i) {
      var v = state.picks[i], cell;
      if (state.done) {
        var mine = state.tries[state.tries.length - 1][i] === c.verdict;
        cell = K.el('span', { class: 'graded' }, [badge(c.verdict), K.el('b', { class: mine ? 'ok' : 'bad', text: mine ? '✓' : '✕', 'aria-label': mine ? 'you were right' : 'you were wrong' })]);
      } else {
        cell = K.el('button', { class: 'pick' + (v === null ? '' : v ? ' v1' : ' v0'), 'data-i': i, text: v === null ? '?' : theme.verdicts[v ? 0 : 1],
          'aria-label': c.name + ': ' + (v === null ? 'not ruled yet' : theme.verdicts[v ? 0 : 1]), onclick: function () {
            cycle(i);
            var again = docket.querySelector('.pick[data-i="' + i + '"]');
            if (again) again.focus({ preventScroll: true });
          } });
      }
      docket.appendChild(row(c, cell));
    });
    submit.hidden = !!state.done;
    submit.disabled = state.picks.indexOf(null) >= 0;
    submit.textContent = state.tries.length ? 'Appeal (last try)' : 'Hand down rulings';
    note.textContent = state.done ? '' : state.tries.length ? 'First ruling: ' + score(state.tries[0]) + ' of 5 correct.' :
      'Tap ? to switch between ' + theme.verdicts[0] + ' and ' + theme.verdicts[1] + '.';
    if (state.done) showResult();
  }

  function showResult() {
    var last = state.tries[state.tries.length - 1];
    var right = score(last), used = state.tries.length;
    var squares = p.docket.map(function (c, i) { return last[i] === c.verdict ? '🟩' : '🟥'; }).join('');
    K.result({
      title: right === 5 ? (used === 1 ? 'Flawless rulings' : 'Upheld on appeal') : right + ' of 5 upheld',
      detail: 'The rule: ' + P.explain(theme, p.rule),
      share: ['📜 ' + squares + (right === 5 ? (used === 1 ? ' first try' : ' on appeal') : '')]
    });
  }

  drawDecided();
  paint();
})();
