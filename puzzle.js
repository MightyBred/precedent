/* Precedent generator: the decided cases leave exactly one rule of the allowed shapes standing. */
(function (root) {
  'use strict';
  var SURNAMES = ['Abbott', 'Barlow', 'Castillo', 'Dunmore', 'Ellery', 'Fontaine', 'Garvey', 'Holt', 'Ibarra', 'Jarvis',
    'Kimura', 'Larkin', 'Mbeki', 'Novak', 'Okafor', 'Pruitt', 'Quill', 'Reyes', 'Salazar', 'Thorne', 'Ueda', 'Vance',
    'Whitlock', 'Xiong', 'Yates', 'Zamora', 'Bright', 'Crane', 'Dray', 'Fenn', 'Gale', 'Hart'];

  // A rule is {op, lits}: each literal is [fact, wanted value].
  // op: 'one', 'all', 'any', 'mix-or' (a and b) or c, 'mix-and' (a or b) and c.
  function holds(rule, facts) {
    var v = rule.lits.map(function (l) { return (facts >> l[0] & 1) === l[1]; });
    switch (rule.op) {
      case 'one': return v[0];
      case 'all': return v.every(Boolean);
      case 'any': return v.some(Boolean);
      case 'mix-or': return (v[0] && v[1]) || v[2];
      case 'mix-and': return (v[0] || v[1]) && v[2];
    }
    return false;
  }

  function table(rule) {
    var t = 0;
    for (var f = 0; f < 16; f++) if (holds(rule, f)) t |= 1 << f;
    return t;
  }

  var RULES = (function () {
    var out = [], seen = {};
    function add(op, lits) {
      var r = { op: op, lits: lits }, t = table(r);
      if (seen[t] !== undefined) return;
      seen[t] = out.length;
      r.table = t;
      out.push(r);
    }
    var a, b, c, x, y, z;
    for (a = 0; a < 4; a++) for (x = 0; x < 2; x++) add('one', [[a, x]]);
    for (a = 0; a < 4; a++) for (b = a + 1; b < 4; b++) for (x = 0; x < 2; x++) for (y = 0; y < 2; y++) {
      add('all', [[a, x], [b, y]]);
      add('any', [[a, x], [b, y]]);
    }
    for (a = 0; a < 4; a++) for (b = a + 1; b < 4; b++) for (c = b + 1; c < 4; c++) {
      for (x = 0; x < 2; x++) for (y = 0; y < 2; y++) for (z = 0; z < 2; z++) {
        add('all', [[a, x], [b, y], [c, z]]);
        add('any', [[a, x], [b, y], [c, z]]);
      }
    }
    for (c = 0; c < 4; c++) for (a = 0; a < 4; a++) for (b = a + 1; b < 4; b++) {
      if (a === c || b === c) continue;
      for (x = 0; x < 2; x++) for (y = 0; y < 2; y++) for (z = 0; z < 2; z++) {
        add('mix-or', [[a, x], [b, y], [c, z]]);
        add('mix-and', [[a, x], [b, y], [c, z]]);
      }
    }
    return out;
  })();

  function shuffle(list, rnd) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = (rnd() * (i + 1)) | 0, t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
    return list;
  }

  // Monday is the gentlest, the weekend the toughest.
  function levelFor(day) { return [2, 2, 3, 3, 1, 2, 2][(((day - 1) % 7) + 7) % 7]; }

  function fits(rule, level) {
    if (level === 1) return rule.lits.length === 2;
    if (level === 2) return rule.lits.length === 3 || rule.lits.length === 2;
    return rule.op === 'mix-or' || rule.op === 'mix-and';
  }

  function consistent(cases, truth) {
    return RULES.filter(function (r) {
      return cases.every(function (f) { return (r.table >> f & 1) === (truth >> f & 1); });
    });
  }

  function generate(day, makeRng, themeCount) {
    var rnd = makeRng(day * 3571 + 555), level = levelFor(day);
    var pool = RULES.filter(function (r) { return fits(r, level); });
    var all = [];
    for (var f = 0; f < 16; f++) all.push(f);

    for (var tries = 1; tries <= 500; tries++) {
      var rule = pool[(rnd() * pool.length) | 0];
      // Level 2 should mostly be three-fact rules.
      if (level === 2 && rule.lits.length === 2 && rnd() < 0.7) continue;
      var shown = [], left = RULES;
      shuffle(all.slice(), rnd).forEach(function (f) {
        if (left.length === 1) return;
        var next = left.filter(function (r) { return (r.table >> f & 1) === (rule.table >> f & 1); });
        if (next.length < left.length) { shown.push(f); left = next; }
      });
      // Drop cases that add nothing.
      shuffle(shown.slice(), rnd).forEach(function (f) {
        var without = shown.filter(function (x) { return x !== f; });
        if (consistent(without, rule.table).length === 1) shown = without;
      });
      if (shown.length > 9) continue;
      var rest = shuffle(all.filter(function (x) { return shown.indexOf(x) < 0; }), rnd);
      while (shown.length < 7) shown.push(rest.pop());
      var yes = rest.filter(function (x) { return rule.table >> x & 1; });
      var no = rest.filter(function (x) { return !(rule.table >> x & 1); });
      var shownYes = shown.filter(function (x) { return rule.table >> x & 1; }).length;
      if (yes.length < 2 || no.length < 2 || shownYes < 2 || shown.length - shownYes < 2) continue;
      var docket = [yes.pop(), yes.pop(), no.pop(), no.pop()];
      var spare = shuffle(yes.concat(no), rnd);
      docket.push(spare[0]);
      var names = shuffle(SURNAMES.slice(), rnd);
      var caption = function () { return names.pop() + ' v. ' + names.pop(); };
      var make = function (facts) { return { name: caption(), facts: facts, verdict: rule.table >> facts & 1 }; };
      return {
        theme: (day - 1) % themeCount, level: level, rule: rule,
        cases: shuffle(shown, rnd).map(make),
        docket: shuffle(docket, rnd).map(make),
        tries: tries
      };
    }
    throw new Error('no puzzle for day ' + day);
  }

  // The rule in plain English, using the court's own phrases.
  function explain(theme, rule) {
    var w = rule.lits.map(function (l) { return theme.facts[l[0]][l[1] ? 1 : 2]; });
    var join = function (list, word) {
      return list.length < 3 ? list.join(' ' + word + ' ') : list.slice(0, -1).join(', ') + ', ' + word + ' ' + list[list.length - 1];
    };
    var head = '“' + theme.verdicts[0] + '” when ';
    if (rule.op === 'one') return head + w[0] + '.';
    if (rule.op === 'all') return head + (w.length === 2 ? 'both: ' : 'all of these: ') + join(w, 'and') + '.';
    if (rule.op === 'any') return head + (w.length === 2 ? 'either: ' : 'any of these: ') + join(w, 'or') + '.';
    if (rule.op === 'mix-or') return head + w[2] + ', or when both of these are true: ' + w[0] + ' and ' + w[1] + '.';
    return head + w[2] + ', and on top of that either ' + w[0] + ' or ' + w[1] + '.';
  }

  var api = { generate: generate, explain: explain, holds: holds, consistent: consistent, RULES: RULES, levelFor: levelFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Puzzle = api;
})(this);
