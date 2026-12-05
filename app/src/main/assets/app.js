/* Math AI — screen logic. Talks to the Android side through window.PA. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const PA = window.PA || window.MockPA;   // MockPA is only used when testing in a browser

  const TOPICS = {
    board: [
      'Sets', 'Relations & Functions', 'Trigonometric Functions', 'Complex Numbers & Quadratic Equations',
      'Linear Inequalities', 'Permutations & Combinations', 'Binomial Theorem', 'Sequences & Series', 'Straight Lines',
      'Conic Sections', 'Intro to 3D Geometry', 'Limits & Derivatives', 'Statistics', 'Probability (Class 11)',
      'Inverse Trigonometric Functions', 'Matrices', 'Determinants', 'Continuity & Differentiability',
      'Applications of Derivatives', 'Integrals', 'Applications of Integrals', 'Differential Equations', 'Vectors',
      'Three Dimensional Geometry', 'Linear Programming', 'Probability (Class 12)'
    ],
    jee: [
      'Quadratic Equations', 'Complex Numbers', 'Sequences & Series', 'Permutations & Combinations', 'Binomial Theorem',
      'Matrices & Determinants', 'Trigonometry', 'Straight Lines & Circles', 'Parabola, Ellipse & Hyperbola',
      'Functions', 'Limits, Continuity & Differentiability', 'Applications of Derivatives', 'Indefinite Integration',
      'Definite Integration', 'Area under Curves', 'Differential Equations', 'Vectors', '3D Geometry', 'Probability',
      'Statistics', 'Sets & Relations'
    ],
    ug: [
      'Real Numbers & Sequences', 'Series & Convergence', 'Limits & Continuity (ε-δ)', 'Differential Calculus',
      'Integral Calculus', 'Multivariable Calculus', 'Vector Calculus', 'Linear Algebra', 'Eigenvalues & Diagonalisation',
      'Ordinary Differential Equations', 'Partial Differential Equations', 'Laplace Transform', 'Fourier Series & Transform',
      'Complex Analysis', 'Numerical Methods', 'Probability & Distributions', 'Statistics & Regression',
      'Group Theory', 'Rings & Fields', 'Discrete Mathematics', 'Analytical Geometry 3D'
    ],
    pg: [
      'Real Analysis', 'Measure & Lebesgue Integration', 'Metric Spaces', 'Topology', 'Functional Analysis',
      'Group Theory (advanced)', 'Rings, Modules & Fields', 'Galois Theory', 'Linear Algebra (advanced)',
      'Complex Analysis', 'ODE Theory', 'PDE', 'Differential Geometry', 'Numerical Analysis', 'Probability Theory',
      'Operations Research', 'Calculus of Variations', 'Number Theory'
    ]
  };
  const LEVEL_SHORT = { board: 'Class 11–12', jee: 'JEE', ug: 'BSc / BTech', pg: 'MSc' };
  const MODE_TAG = { trick: 'Quick tricks', visual: 'Picture lesson', ask: '', teach: 'Teach me', board: 'Exam answer', quiz: 'Quiz', check: 'Check my work',
    formula: 'Formulas', practice: 'Practice', paper: 'Question paper', suggest: 'Suggestion' };
  // full mock papers offered first in Practice, per level
  const MOCKS = {
    board: [
      ['★ Mock paper: Sem III (40 MCQ)', 'Make a FULL MOCK PAPER for WBCHSE Class 12 Semester III Mathematics: 40 MCQs, '
        + '1 mark each, 40 marks, 1 hour 15 minutes, covering the whole Semester III syllabus at the official paper\'s '
        + 'difficulty, including match-the-column, statement-based and assertion-reason questions.'],
      ['★ Mock paper: Sem IV (40 marks)', 'Make a FULL MOCK PAPER for WBCHSE Class 12 Semester IV Mathematics: 40 marks, '
        + 'all written. Short answer questions of 2 marks each (12 marks in total) and descriptive questions of 3 or 4 '
        + 'marks each (28 marks in total). Chapter marks: Vectors 5, Three Dimensional Geometry 10, Integrals 9, '
        + 'Application of Integrals 6, Differential Equations 5, Linear Programming 5.']
    ],
    jee: [
      ['★ Mock test: JEE Main maths', 'Make a FULL MOCK PAPER for JEE Main Mathematics: 20 single-correct MCQs and 5 '
        + 'numerical-value questions, +4 / −1 marking (no negative marking for numerical), mixed chapters, real JEE difficulty.']
    ],
    ug: [['★ Mixed revision test', 'Make a FULL MOCK PAPER: a 50-mark mixed BSc/BTech mathematics revision test across '
      + 'calculus, linear algebra, ODEs, vector calculus and probability, with marks beside each question.']],
    pg: [['★ Mixed revision test', 'Make a FULL MOCK PAPER: a CSIR-NET / GATE style mixed MSc mathematics test of 20 '
      + 'questions across analysis, algebra, linear algebra, complex analysis, topology and ODE/PDE.']]
  };
  const CHIP_ASK = { trick: 'Quick tricks and simple formulas for ', visual: 'Teach me with pictures: ', teach: 'Teach me ', quiz: 'Quiz me on ', formula: 'Formula sheet for ', practice: 'Practice set on ' };
  const PLACE = {
    trick: 'Which formula or topic do you want a quick trick for?',
    visual: 'What should I teach you with pictures? e.g. a chapter, a topic or a question',
    paper: 'Or type: e.g. 35 marks paper on Optics, with answers',
    ask: 'Ask any maths question…',
    teach: 'Which topic should I teach you?',
    board: 'Which question should I answer for the exam?',
    quiz: 'Pick a topic, or type your answer…',
    check: 'Add your answers (📷 or 📄), then send',
    formula: 'Which topic\'s formulas do you need?',
    practice: 'Which topic should I make questions on?',
    suggest: 'Tap a chapter above, or type one for its suggestion'
  };

  const S = {
    chatId: '', msgs: [], sugg: {}, suggPending: '', mode: 'ask', marks: 3, attached: false, busy: false,
    settings: { lang: 'en', level: 'board', theme: 'light', size: 'm', ai: 'auto', cmodel: 'sonnet', first: 'claude', omodel: 'smart', easy: 'gemini', medium: 'openai', hard: 'claude', teamhard: 'off', strong: 'on' }, hasKey: false,
    keys: { claude: false, openai: false, gemini: false },
    liveEl: null, liveText: '', raf: 0,
    nextLv: '',
    pdf: { book: null, page: 1 }
  };

  // ------------------------------------------------------------------ helpers
  function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }
  function scrollDown(force) {
    const f = $('#feed');
    if (force || f.scrollHeight - f.scrollTop - f.clientHeight < 220) f.scrollTop = f.scrollHeight;
  }
  function call(name, ...args) {
    try { return PA[name](...args); } catch (e) { toast('Error: ' + e.message); return null; }
  }
  function when(t) {
    const d = new Date(t), now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }

  // ------------------------------------------------------------------ settings / look
  const NAMES = { claude: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
  function multi() { return S.settings.ai === 'auto' || S.settings.ai === 'all'; }
  function keyCount() { return ['claude', 'openai', 'gemini'].filter((k) => S.keys[k]).length; }
  function aiSummary(cname) {
    if (multi()) {
      const have = ['claude', 'openai', 'gemini'].filter((k) => S.keys[k]);
      if (have.length >= 2) return (S.settings.ai === 'all' ? 'All ' : 'Auto · ') + have.length + ' AIs';
      if (have.length === 1) return have[0] === 'claude' ? cname : NAMES[have[0]];
      return 'Auto';
    }
    return S.settings.ai === 'claude' ? cname : NAMES[S.settings.ai] || 'Gemini';
  }

  const LV = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  const AGENT = { easy: 'Quick tutor', medium: 'Step-by-step teacher', hard: 'Expert solver' };
  /** which AI answers a question of this level, with the current settings */
  function aiFor(lv) {
    const have = ['claude', 'openai', 'gemini'].filter((k) => S.keys[k]);
    if (!have.length) return '';
    if (S.settings.ai === 'auto' && have.length >= 2) {
      const want = S.settings[lv];
      const pick = S.keys[want] ? want
        : ({ easy: ['gemini', 'openai', 'claude'], medium: ['openai', 'claude', 'gemini'], hard: ['claude', 'openai', 'gemini'] }[lv]).find((k) => S.keys[k]);
      return pick;
    }
    if (S.settings.ai === 'all') return S.settings.first;
    return S.keys[S.settings.ai] ? S.settings.ai : have[0];
  }
  function aiLong(ai, lv) {
    if (!ai) return '';
    const strong = lv === 'hard' && S.settings.strong === 'on';
    return NAMES[ai] + (strong && ai === 'claude' ? ' Opus' : strong && ai === 'openai' ? ' Best' : '');
  }
  function setNextLv(lv) {
    S.nextLv = lv;
    const b = $('#lvBtn');
    b.textContent = lv ? { easy: '🟢 Easy', medium: '🟡 Medium', hard: '🔴 Hard' }[lv] : '🎯 Auto';
    b.classList.toggle('set', !!lv);
  }
  function openLvSheet() {
    $$('#lvSheet [data-sub]').forEach((el) => {
      const lv = el.dataset.sub;
      el.textContent = lv ? AGENT[lv] + ' · ' + aiLong(aiFor(lv), lv)
        : 'The app reads the question and picks the level, the teaching agent and the AI';
    });
    $$('#lvSheet .lv-opt').forEach((b) => b.classList.toggle('on', b.dataset.lv === S.nextLv));
    $('#lvSheet').hidden = false;
  }

  // ---- question paper maker
  const SUBJ = 'Mathematics';
  function openPaper() { if (window.Papers) Papers.open(); }
  /** "Save as PDF": lay the paper out on A4 and open Android's print screen */
  function printPaper(m) {
    const area = $('#printArea');
    area.innerHTML = MathRender.render(m.text, false);
    markPaper(area);
    const first = (m.text.match(/Class[^\n]*/) || [''])[0].replace(/[*#]/g, '').trim();
    call('printPaper', (SUBJ + ' ' + first).slice(0, 60) || 'Question paper');
  }
  /** right-align the "[2]" marks at the end of each question, start the answer key on a new page */
  function markPaper(root) {
    root.querySelectorAll('p, li').forEach((el) => {
      const h = el.innerHTML;
      const mm = h.match(/\s*\[(\d+(?:\.5|½)?(?:\s*[×x]\s*\d+\s*=\s*\d+)?)\]\s*$/);
      if (mm) el.innerHTML = h.slice(0, mm.index) + ' <span class="qm">[' + mm[1] + ']</span>';
    });
    root.querySelectorAll('h2, h3').forEach((h) => { if (/answer key/i.test(h.textContent)) h.classList.add('newpage'); });
  }

  // ---- question-paper booklet PDF
  function bookletCard(m, index) {
    const b = m.booklet || {};
    const c = document.createElement('div');
    c.className = 'pdf-card bk-card';
    c.innerHTML = '<span class="big">📘</span><div class="t"><b>Question paper booklet</b>'
      + (b.serial ? 'Q.B. Sl. No. ' + esc(b.qb) + ' · Serial No. ' + esc(b.serial) : 'Board-style PDF')
      + '</div><div class="bk-btns"></div>';
    const btns = c.querySelector('.bk-btns');
    const btn = (t, f) => { const x = document.createElement('button'); x.textContent = t; x.onclick = f; btns.appendChild(x); };
    if (m.qpdf) {
      btn('Open', () => call('openPdf', S.chatId, index, false));
      btn('Share', () => call('openPdf', S.chatId, index, true));
    } else {
      btn(S.bookletBusy ? 'Making…' : 'Make PDF', () => makeBooklet(m, index));
    }
    btn('✍️ Check my answers', () => {
      setMode('check', true);
      $('#input').value = 'My answer script for Model Question Paper Serial No. ' + (b.serial || '') + ' (Q.B. Sl. No. '
        + (b.qb || '') + '). Check it against this paper.';
      autoGrow();
      $('#photoSheet').hidden = false;
    });
    return c;
  }
  // ---- any answer as a PDF
  function questionFor(index) {
    for (let i = index - 1; i >= 0; i--) if (S.msgs[i] && S.msgs[i].role === 'user') return S.msgs[i].text || '';
    return '';
  }
  // ---- the app's own voice typing
  const V = { on: false, t0: 0, timer: 0, levels: [] };
  function voiceUi(state, text) {
    const sh = $('#voiceSheet');
    if (!sh) return;
    if (state === 'off') {
      sh.hidden = true; V.on = false; clearInterval(V.timer);
      $('#micBtn').classList.remove('listening');
      return;
    }
    sh.hidden = false;
    $('#micBtn').classList.add('listening');
    $('#vState').textContent = text;
    $('#vDone').hidden = state !== 'listen';
    sh.classList.toggle('busy', state === 'busy');
  }
  function voiceBars() {
    const box = $('#vBars');
    if (!box.children.length) for (let i = 0; i < 28; i++) box.appendChild(document.createElement('i'));
    const bars = box.children;
    for (let i = 0; i < bars.length; i++) {
      const l = V.levels[V.levels.length - bars.length + i] || 0;
      bars[i].style.height = Math.round(6 + l * 52) + 'px';
    }
  }
  function micTap() {
    if (V.on) { call('voiceStop'); return; }
    const r = call('voiceStart');
    if (r === 'google') {                          // no Gemini / ChatGPT key: the phone's own voice typing
      $('#micBtn').classList.add('listening');
      call('voice', S.settings.lang);
      return;
    }
    V.levels = [];
    voiceBars();
    voiceUi('listen', 'Starting the microphone…');
  }

  function makeDoc(m, index) {
    if (S.docBusy || !window.DocPdf) return;
    S.docBusy = true;
    const chatId = S.chatId;
    toast('Making the PDF…');
    DocPdf.make(m.text, {
      render: (t) => MathRender.render(t, false),
      fit: null,
      app: 'Math AI',
      question: questionFor(index),
      send: (i, n, b64) => call('paperPage', i, n, b64),
      done: (n, title) => call('docDone', chatId, index, n, title),
      progress: (t) => toast(t)
    }).catch((e) => { S.docBusy = false; toast('Could not make the PDF: ' + e.message); });
  }

  function makeBooklet(m, index) {
    if (S.bookletBusy || !window.Booklet) return;
    S.bookletBusy = true;
    const chatId = S.chatId;
    Booklet.make(m, {
      render: (t) => MathRender.render(t, false),
      fit: null,
      subject: SUBJ, short: 'MATH', app: 'Math AI',
      send: (i, n, b64) => call('paperPage', i, n, b64),
      done: (n) => call('paperDone', chatId, index, n),
      progress: (t) => toast(t)
    }).catch((e) => { S.bookletBusy = false; toast('Could not make the PDF: ' + e.message); });
  }

  function applyLook() {
    const r = document.documentElement;
    r.classList.toggle('dark', S.settings.theme === 'dark');
    r.classList.remove('fs-s', 'fs-m', 'fs-l'); r.classList.add('fs-' + (S.settings.size || 'm'));
    const cname = 'Claude ' + ({ haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' }[S.settings.cmodel] || '');
    const ai = aiSummary(cname);
    $('#levelLabel').textContent = (LEVEL_SHORT[S.settings.level] || 'Class 11–12')
      + (S.settings.lang === 'bn' ? ' · বাংলা' : '') + ' · ' + ai;
    const n = keyCount();
    $('#routeRow').hidden = S.settings.ai !== 'auto' || n < 2;
    $('#firstRow').hidden = !(S.settings.ai === 'all' || (S.settings.ai === 'auto' && S.settings.teamhard === 'on')) || n < 2;
    $$('#routeRow .seg.mini button').forEach((b) => b.classList.toggle('nokey', !S.keys[b.dataset.v]));
    const who = (lv) => NAMES[S.settings[lv]] + (S.keys[S.settings[lv]] ? '' : ' (no key: the next AI answers)');
    $('#aiNote').textContent = S.settings.ai === 'auto'
      ? (n >= 2
        ? 'Auto: the app reads each question, decides whether it is easy, medium or hard, and gives it to one AI — easy → '
          + who('easy') + ', medium → ' + who('medium') + ', hard → ' + who('hard') + '. A lesson or quiz stays with the AI '
          + 'that started it. If an AI fails, the next one answers. Each answer shows the level and who answered.'
          + (S.settings.teamhard === 'on' ? ' The hardest problems go to all AIs together and their answers are compared.' : '')
        : 'Auto: add at least two keys below and the AIs work together on hard problems. With one key, that AI answers.')
      : S.settings.ai === 'all'
        ? 'All together: every question is solved by all your AIs and checked against each other (lessons and quizzes '
          + 'by the main AI only). Most accurate, but slower and uses more credit.'
        : S.settings.ai === 'claude' ? 'Only Claude answers. Needs a Claude API key with credit.'
          : S.settings.ai === 'openai' ? 'Only ChatGPT answers. Needs an OpenAI API key with credit.'
            : 'Only Gemini answers, free, with limits per minute and per day.';
    $('#omodelNote').textContent = {
      fast: 'Fast (GPT-6.1 Terra): cheapest. Good for quick doubts and quizzes.',
      smart: 'Smart (GPT-6.2 Sol): fast and strong. Best value.',
      best: 'Best (GPT-6.2 Astra): OpenAI\'s strongest model. Slower and costs more. For the hardest problems.'
    }[S.settings.omodel] || '';
    $('#cmodelNote').textContent = {
      haiku: 'Haiku: cheapest and fastest. Good for quick doubts and quizzes.',
      sonnet: 'Sonnet: best value. Strong at proofs, calculus and long problems.',
      opus: 'Opus: strongest and about twice the price of Sonnet. For the hardest JEE and MSc problems.'
    }[S.settings.cmodel] || '';
    $$('.key-card').forEach((c) => c.classList.toggle('off', !multi() && c.dataset.ai !== S.settings.ai));
    $$('.seg[data-setting]').forEach((seg) => {
      const v = S.settings[seg.dataset.setting];
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    });
    call('setDark', S.settings.theme === 'dark');
  }

  // ------------------------------------------------------------------ messages
  function msgEl(m, index) {
    const wrap = document.createElement('div');
    if (m.role === 'user') {
      wrap.className = 'msg user';
      const tag = MODE_TAG[m.mode] ? MODE_TAG[m.mode] + (m.mode === 'board' && m.marks ? ' · ' + m.marks + ' marks' : '') : '';
      wrap.innerHTML = (tag ? '<div class="tag">' + esc(tag) + '</div>' : '')
        + (m.img ? '<img alt="photo">' : '')
        + (m.pdf ? '<div class="pdf-tag">📄 ' + esc(m.pdf) + '</div>' : '')
        + (m.text ? '<div class="bubble">' + esc(m.text) + '</div>' : '');
      if (m.img) { const im = wrap.querySelector('img'); im.src = m.img; im.onclick = () => call('viewPhoto', S.chatId, index); }
    } else {
      wrap.className = 'msg ai' + (m.error ? ' err' : '');
      wrap.innerHTML = '<div class="card md"></div><div class="acts"></div>';
      const card = wrap.querySelector('.card');
      const who = aiLabel(m);
      const head = who ? '<div class="ai-label ' + (m.ai || '') + '"><i></i>' + esc(who)
        + costTag(m) + checkTag(m) + (m.second ? ' · second opinion' : '') + (m.level ? ' · ' + (m.agent || m.level) + ' · ' + m.level + (m.picked ? ' (your pick)' : '') : '') + (m.team ? teamBadge(m) : '') + '</div>' : '';
      if (m.error) card.innerHTML = head + '<p>⚠️ ' + esc(m.text) + '</p>';
      else card.innerHTML = head + (m.note ? '<p class="ai-note">' + esc(m.note) + '</p>' : '') + pdfCard(m) + MathRender.render(m.text, false);
      const pc = card.querySelector('.pdf-card');
      if (pc) {
        pc.querySelector('.open').onclick = () => call('openPdf', S.chatId, index, false);
        pc.querySelector('.share').onclick = () => call('openPdf', S.chatId, index, true);
      }
      if (m.paper && !m.error) { card.classList.add('paper'); markPaper(card); card.insertBefore(bookletCard(m, index), card.children[1] || null); }
      if (m.team && !m.error) appendTeam(card, m);
      addActs(wrap, m, index);
    }
    return wrap;
  }

  function teamBadge(m) {
    const ok = m.team.filter((t) => !t.error).length;
    return ok >= 2 ? ' · checked with ' + ok + ' AIs' : '';
  }
  /** "See each AI's own answer": the separate solutions behind a team answer, drawn when opened */
  function appendTeam(card, m) {
    const d = document.createElement('details'); d.className = 'team';
    d.innerHTML = '<summary>See each AI\'s own answer (' + m.team.length + ')</summary>';
    d.addEventListener('toggle', () => {
      if (!d.open || d.dataset.done) return;
      d.dataset.done = '1';
      m.team.forEach((t) => {
        const one = document.createElement('div'); one.className = 'team-one';
        one.innerHTML = '<div class="ai-label ' + esc(t.ai) + '"><i></i>' + esc(NAMES[t.ai] || t.ai) + '</div>'
          + (t.error ? '<p>⚠️ ' + esc(t.error) + '</p>' : MathRender.render(t.text, false));
        d.appendChild(one);
      });
    });
    card.appendChild(d);
  }

  function addActs(wrap, m, index) {
    const a = wrap.querySelector('.acts'); a.innerHTML = '';
    const isLast = index === S.msgs.length - 1;
    const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; a.appendChild(b); };
    if (!m.error) {
      add('Copy', () => { call('copy', m.text); toast('Copied'); });
      add('Share', () => call('share', m.text));
      if (m.dpdf) {
        add('📄 Open PDF', () => call('openDoc', S.chatId, index, false));
        add('Share PDF', () => call('openDoc', S.chatId, index, true));
      } else {
        add(S.docBusy ? 'Making PDF…' : '📄 PDF', () => makeDoc(m, index));
      }
    }
    if (isLast && !S.busy) {
      const since = S.msgs.slice(lastUserIndex() + 1);
      const teamDone = since.some((x) => x.team && !x.error);
      ['claude', 'openai', 'gemini'].forEach((other) => {
        if (teamDone || !m.ai || other === m.ai || !S.keys[other]) return;
        if (since.some((x) => x.ai === other && !x.error)) return;
        add('Ask ' + NAMES[other] + ' too', () => call('secondOpinion', S.chatId, other));
        a.lastChild.className = 'other';
      });
      const lu = S.msgs[lastUserIndex()] || {};
      if (!m.error && !/visual|check|paper/.test(lu.mode || '')) add('🖼️ Explain with pictures', pictureAgain);
      if (!m.error && !/trick|check|paper/.test(lu.mode || '')) add('⚡ Short trick', () => trickFor('', ''));
      if (!m.error && lu.mode === 'suggest' && !/\*\*Answer/.test(m.text || '')) {
        add('✍️ Answers for ★★★', () => { setMode('suggest', true); send('Give the answers for the ★★★ questions, exam-style.'); });
        add('✍️ All answers', () => { setMode('suggest', true); send('Give the answers for all the questions, exam-style.'); });
      }
      if (!m.error && lu.mode === 'suggest') {
        const k = suggKeyOf(S.chatId);
        const first = S.msgs.find((x) => x.role === 'user');
        if (k && first) add('🆕 New set', () => suggest(k, first.text.replace(/ Give a different set from the last suggestion\.$/, ''), true));
      }
      if (lu.mode !== 'suggest') add('↻ Try again', () => retry());
    }
  }

  function aiLabel(m) {
    const model = m.model || '';
    if (m.ai === 'claude' || model.startsWith('claude')) {
      const f = (model.match(/claude-([a-z]+)/) || [])[1];
      return 'Claude' + (f ? ' ' + f.charAt(0).toUpperCase() + f.slice(1) : '');
    }
    if (m.ai === 'openai' || model.startsWith('gpt')) {
      const v = (model.match(/^gpt-([0-9.]+)-([a-z]+)/) || []);
      return 'ChatGPT' + (v[2] ? ' · ' + v[2].charAt(0).toUpperCase() + v[2].slice(1) : '');
    }
    if (m.ai === 'gemini' || model.startsWith('gemini')) return 'Gemini';
    return '';
  }
  function pdfCard(m) {
    if (!m.marked) return '';
    return '<div class="pdf-card"><span class="big">📝</span><div class="t"><b>Marked script'
      + (m.score ? ': ' + esc(m.score) : '') + '</b>Red-ink marks on every page + marks grid</div>'
      + '<button class="open">Open</button><button class="share">Share</button></div>';
  }
  function lastUserIndex() {
    for (let i = S.msgs.length - 1; i >= 0; i--) if (S.msgs[i].role === 'user') return i;
    return -1;
  }

  function renderAll() {
    const box = $('#msgs'); box.innerHTML = '';
    S.msgs.forEach((m, i) => box.appendChild(msgEl(m, i)));
    $('#welcome').hidden = S.msgs.length > 0;
    if (!S.msgs.length) renderWeak();
    noKeyBanner();
    scrollDown(true);
  }

  function noKeyBanner() {
    const old = $('.banner'); if (old) old.remove();
    if (S.hasKey) return;
    const b = document.createElement('div'); b.className = 'banner';
    b.innerHTML = '🔑 First add your ' + ({ claude: 'Claude', openai: 'ChatGPT (OpenAI)', gemini: 'free Gemini' }[S.settings.ai] || 'Claude, ChatGPT or Gemini') + ' key. <button>Open settings</button>';
    b.querySelector('button').onclick = openSettings;
    $('#feed').insertBefore(b, $('#feed').firstChild);
  }

  // live (streaming) answer
  function startLive() {
    const wrap = document.createElement('div');
    wrap.className = 'msg ai live';
    wrap.innerHTML = '<div class="card md"><div class="typing"><i></i><i></i><i></i></div><span class="thinking-note">Thinking…</span></div>';
    $('#msgs').appendChild(wrap);
    S.liveEl = wrap; S.liveText = '';
    scrollDown(true);
  }
  function paintLive() {
    S.raf = 0;
    if (!S.liveEl || !S.liveText) return;
    S.liveEl.querySelector('.card').innerHTML = MathRender.render(S.liveText, true) + '<div class="typing"><i></i><i></i><i></i></div>';
    scrollDown(false);
  }

  function setBusy(b) {
    S.busy = b;
    $('#app').classList.toggle('busy', b);
    $('#sendBtn').setAttribute('aria-label', b ? 'Stop' : 'Send');
  }

  // ------------------------------------------------------------------ sending
  function send(textOverride) {
    if (S.busy) { call('stop'); return; }
    let text = (textOverride != null ? textOverride : $('#input').value).trim();
    if (!text && !S.attached) {
      toast(S.mode === 'check' ? 'Add a photo or PDF of your answers first' : 'Type a question first');
      return;
    }
    if (!S.hasKey) { openSettings(); toast('Add an AI key in Settings first'); return; }
    if (S.mode === 'check' && !S.attached && text.length < 40) {
      toast('Add a photo or PDF of your written answers (📷 / 📄), or type your full solution');
      return;
    }
    call('setNextLevel', S.nextLv);
    const ok = call('send', S.chatId || '', text, S.mode, S.mode === 'board' ? S.marks : 0);
    if (ok) setNextLv('');
    if (ok === false) return;
    $('#input').value = ''; autoGrow();
    clearAttachUi();
  }

  function retry() {
    if (S.busy || !S.chatId) return;
    call('retry', S.chatId);
  }

  // ------------------------------------------------------------------ callbacks from Android
  window.App = {
    /** whole chat (after creating it / adding the student's message) */
    onChat(json) {
      const c = JSON.parse(json);
      S.chatId = c.id; S.msgs = c.messages || [];
      if (S.suggPending) {
        S.sugg[S.suggPending] = c.id; S.suggPending = '';
        call('adaptSet', 'sugg', JSON.stringify(S.sugg));
      }
      renderAll();
    },
    onStart(chatId) {
      if (chatId !== S.chatId) return;
      setBusy(true); startLive();
    },
    /** team mode: which AIs are still solving, and who is comparing the answers */
    onTeam(chatId, json) {
      if (chatId !== S.chatId || !S.liveEl || S.liveText) return;
      const j = JSON.parse(json);
      const chips = j.ais.map((x) => '<span class="tm ' + x.state + ' ' + esc(x.ai) + '">' + esc(NAMES[x.ai] || x.ai)
        + (x.state === 'ok' ? ' ✓' : x.state === 'fail' ? ' ✗' : ' …') + '</span>').join('');
      const head = j.judge ? 'Comparing the answers — ' + (NAMES[j.judge] || j.judge) + ' is checking them'
        : 'Hard problem: ' + j.ais.length + ' AIs are solving it together';
      S.liveEl.querySelector('.card').innerHTML = '<div class="team-live"><b>' + esc(head) + '</b><div class="tms">' + chips
        + '</div></div><div class="typing"><i></i><i></i><i></i></div>';
      scrollDown(false);
    },
    /** Auto mode: how hard the question looked, and which AI got it */
    onRoute(chatId, level, ai, agent) {
      if (chatId !== S.chatId || !S.liveEl || S.liveText) return;
      const note = S.liveEl.querySelector('.thinking-note');
      const lv = { easy: 'Easy question', medium: 'Medium problem', hard: 'Hard problem' }[level] || 'Question';
      if (note) note.textContent = lv + ' → ' + (agent || 'teacher') + ' · '
        + (ai === 'team' ? 'all AIs together…' : aiLong(ai, level) + ' is working…');
    },
    /** an answer PDF is saved (json = the updated chat; where = its place in Downloads), or failed (json = '') */
    onDocPdf(chatId, index, json, where) {
      S.docBusy = false;
      if (!json || chatId !== S.chatId) { if (json === '') renderAll(); return; }
      S.msgs = JSON.parse(json).messages || [];
      renderAll();
      toast(where ? 'PDF saved in ' + where : 'PDF ready');
      call('openDoc', chatId, index, false);
    },
    /** the booklet PDF is saved (json = the updated chat), or failed (json = '') */
    onPaperPdf(chatId, index, json) {
      S.bookletBusy = false;
      if (!json || chatId !== S.chatId) return;
      S.msgs = JSON.parse(json).messages || [];
      renderAll();
      toast('PDF ready — Q.B. booklet saved');
      call('openPdf', chatId, index, false);
    },
    onDelta(chatId, fullText) {
      if (chatId !== S.chatId || !S.liveEl) return;
      S.liveText = fullText;
      if (!S.raf) S.raf = requestAnimationFrame(paintLive);
    },
    onDone(chatId, json) {
      setBusy(false);
      if (chatId !== S.chatId) return;
      const c = JSON.parse(json);
      S.msgs = c.messages || [];
      S.liveEl = null;
      renderAll();
      const lastIdx = S.msgs.length - 1, lastMsg = S.msgs[lastIdx];
      if (lastMsg && lastMsg.paper && lastMsg.booklet && !lastMsg.qpdf && !lastMsg.error) setTimeout(() => makeBooklet(lastMsg, lastIdx), 300);
      else if (lastMsg && lastMsg.autopdf && !lastMsg.dpdf && !lastMsg.error) setTimeout(() => makeDoc(lastMsg, lastIdx), 300);
      // keep the start of the new answer in view instead of jumping to its end
      const last = $('#msgs').lastElementChild;
      if (last) last.scrollIntoView({ block: 'start' });
    },
    onAttach(dataUrl, label) {
      S.attached = true;
      $('#attachImg').src = dataUrl; $('#attach').hidden = false;
      $('#attachLabel').textContent = label ? '📄 ' + label.charAt(0).toUpperCase() + label.slice(1) : 'Photo added';
      $('#photoSheet').hidden = true;
      if (label) {
        $('#pdfPage').hidden = true;
        toast(S.mode === 'check' ? 'PDF added. Tap send to check it.' : 'PDF added. Type your question, or just send.');
      }
      $('#input').focus();
    },
    // ---- PDF upload
    onPdfProgress(pct, text) {
      $('#photoSheet').hidden = true;
      $('#pdfBusy').hidden = false;
      $('.prog').classList.toggle('unknown', pct < 0);
      $('#pdfBar').style.width = (pct < 0 ? 35 : pct) + '%';
      $('#pdfProgText').textContent = text;
      $('#pdfCancel').hidden = !/^Upload|^Opening/.test(text);
    },
    onPdfDone() { $('#pdfBusy').hidden = true; S.pdf.busy = false; $('#usePages').disabled = false; },
    /** a PDF longer than 30 pages: let the student choose the pages */
    onPdfPick(json) {
      const b = JSON.parse(json);
      S.pdf.book = b;
      $('#pdfTitle').textContent = b.name;
      $('#pdfNote').textContent = 'This PDF has ' + b.pages + ' pages. Choose up to 30 pages to send with your question.';
      $('#pgTotal').textContent = b.pages;
      $('#pageImg').removeAttribute('src');
      $('#pdfPage').hidden = false;
      goPage(1);
      $('#pgFrom').value = 1; $('#pgTo').value = Math.min(30, b.pages);
    },
    onPdfPage(id, page, dataUrl) {
      if (!S.pdf.book || S.pdf.book.id !== id || page !== S.pdf.page) return;
      $('#pageWait').hidden = true;
      if (dataUrl) { $('#pageImg').src = dataUrl; $('#pageBox').scrollTop = 0; }
    },
    onVoice(text) {
      voiceUi('off');
      $('#micBtn').classList.remove('listening');
      if (!text) return;
      const i = $('#input');
      i.value = (i.value ? i.value.trim() + ' ' : '') + text;
      autoGrow();
    },
    onVoiceReady() {
      V.on = true; V.t0 = Date.now(); V.levels = [];
      voiceUi('listen', 'Listening… speak your question');
      clearInterval(V.timer);
      V.timer = setInterval(() => {
        const s = Math.floor((Date.now() - V.t0) / 1000);
        $('#vTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      }, 250);
    },
    onVoiceLevel(l) { V.levels.push(l); if (V.levels.length > 60) V.levels.shift(); voiceBars(); },
    onVoiceBusy() { V.on = false; clearInterval(V.timer); voiceUi('busy', '✍️ Writing down what you said…'); },
    onVoiceErr(msg) { voiceUi('off'); if (msg) toast(msg); },
    onVoiceEnd() { voiceUi('off'); },
    /** text shared to the app from another app */
    setInput(text) {
      if (S.msgs.length && !S.busy) newChat();
      $('#input').value = text; autoGrow(); $('#input').focus();
    },
    onKeyTest(which, ok, msg) {
      const st = keyCard(which).querySelector('.status'); st.className = 'status ' + (ok ? 'ok' : 'bad'); st.textContent = msg;
    },
    toast,
    back() {
      // Android back button. Return true if we handled it.
      if (!$('#lvSheet').hidden) { $('#lvSheet').hidden = true; return true; }
      if (!$('#paperSheet').hidden) { $('#paperSheet').hidden = true; return true; }
      if (!$('#settings').hidden) { closeSettings(); return true; }
      if (!$('#pdfBusy').hidden) return true;
      if (!$('#pdfPage').hidden) { $('#pdfPage').hidden = true; return true; }
      if (!$('#drawer').hidden) { $('#drawer').hidden = true; return true; }
      if (!$('#photoSheet').hidden) { $('#photoSheet').hidden = true; return true; }
      if (S.msgs.length && !S.busy) { newChat(); return true; }
      return false;
    }
  };

  // ------------------------------------------------------------------ chats
  function newChat() {
    if (S.busy) call('stop');
    S.chatId = ''; S.msgs = [];
    renderAll(); $('#drawer').hidden = true;
    setMode('ask');
  }
  function openChat(id) {
    const j = call('openChat', id); if (!j) return;
    const c = JSON.parse(j);
    S.chatId = c.id; S.msgs = c.messages || [];
    const lastUser = [...S.msgs].reverse().find((m) => m.role === 'user');
    setMode(lastUser && lastUser.mode ? lastUser.mode : 'ask', true);
    if (lastUser && lastUser.marks) setMarks(lastUser.marks);
    renderAll(); $('#drawer').hidden = true;
  }
  function showChats() {
    const list = JSON.parse(call('listChats') || '[]');
    const box = $('#chatList'); box.innerHTML = '';
    if (!list.length) box.innerHTML = '<div class="empty">No chats yet. Ask your first question!</div>';
    list.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'chat-item' + (c.id === S.chatId ? ' on' : '');
      row.innerHTML = '<div class="t"><b></b><span></span></div><button class="del" aria-label="Delete">✕</button>';
      row.querySelector('b').textContent = c.title || 'Photo question';
      row.querySelector('span').textContent = when(c.time) + (c.count ? ' · ' + c.count + ' messages' : '');
      row.querySelector('.t').onclick = () => openChat(c.id);
      row.querySelector('.del').onclick = (e) => {
        e.stopPropagation();
        if (!confirmTwice(row)) return;
        call('deleteChat', c.id);
        if (c.id === S.chatId) newChat();
        showChats();
      };
      box.appendChild(row);
    });
    $('#drawer').hidden = false;
  }
  // first tap arms the button, second tap deletes (no blocking dialogs)
  function confirmTwice(row) {
    const b = row.querySelector('.del');
    if (b.dataset.armed) return true;
    b.dataset.armed = '1'; b.textContent = 'Delete?'; b.style.width = 'auto'; b.style.padding = '0 10px';
    b.style.color = 'var(--bad)';
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '✕'; b.style = ''; } }, 3000);
    return false;
  }

  // ------------------------------------------------------------------ modes
  function setMode(m, quiet) {
    S.mode = m;
    $$('.mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    $('#marksRow').hidden = m !== 'board';
    const chips = m === 'formula' || m === 'practice' || (m === 'suggest' && !modeRunning(m)) || ((m === 'quiz' || m === 'teach' || m === 'visual' || m === 'trick') && !modeRunning(m));
    $('#chapters').hidden = !chips;
    if (chips) buildTopics();
    $('#input').placeholder = PLACE[m];
    if (m === 'check' && !S.attached && !quiet) $('#photoSheet').hidden = false;
  }
  function modeRunning(m) {
    return S.msgs.some((x) => x.role === 'user' && x.mode === m);
  }
  function buildTopics() {
    const chips = $('#chapters'); chips.innerHTML = '';
    if (S.mode === 'suggest') { suggestChips(chips); return; }
    if (S.mode === 'practice') {
      (MOCKS[S.settings.level] || MOCKS.board).forEach(([label, q]) => {
        const b = document.createElement('button'); b.className = 'chap mock'; b.textContent = label;
        b.onclick = () => send(q);
        chips.appendChild(b);
      });
    }
    (TOPICS[S.settings.level] || TOPICS.board).forEach((c) => {
      const b = document.createElement('button'); b.className = 'chap'; b.textContent = c;
      b.onclick = () => send((CHIP_ASK[S.mode] || 'Teach me ') + c + '.');
      chips.appendChild(b);
    });
    chips.scrollLeft = 0;
  }
  // ------------------------------------------------------------------ suggestion (exam-likely questions)
  // One tap = one cheap request (free Gemini first, else Claude Haiku / ChatGPT Terra), questions only. The suggestion is
  // saved as a chat; tapping the same chapter again opens it for free instead of asking the AI again.
  function suggestChips(box) {
    box.innerHTML = '';
    const add = (label, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = fn; box.appendChild(b); };
    const lv = S.settings.level;
    if (lv === 'board' && window.Papers && Papers.suggestUnits) {
      const su = Papers.suggestUnits('math');
      add('★ Full Sem IV suggestion', 'chap mock', () => suggest('Sem IV · all chapters', 'Suggestion for the whole ' + su.exam
        + '. Chapter split: ' + su.all + '.'));
      add('★ Whole Class XII', 'chap mock', () => suggest('Class XII · both semesters', 'Suggestion for the whole WBCHSE Class XII '
        + su.subject + ' syllabus (both semesters, old full-year HS style). Semester III chapters (MCQ exam): ' + su.sem3
        + '. Semester IV chapters: ' + su.all + '.'));
      su.units.forEach(([t, split]) => add(t, 'chap', () => suggest('Sem IV · ' + t, 'Suggestion: ' + t + ' — ' + su.exam
        + '. This chapter carries ' + split + '.')));
    } else {
      const exam = { jee: 'JEE Main / Advanced', ug: 'a BSc / BTech university semester exam', bsc: 'a BSc / BTech university semester exam',
        pg: 'an MSc semester exam / CSIR-NET / GATE / IIT JAM', msc: 'an MSc semester exam / CSIR-NET / GATE / IIT JAM' }[lv] || 'the exam';
      (TOPICS[lv] || TOPICS.board).forEach((t) => add(t, 'chap', () => suggest(lv + ' · ' + t, 'Suggestion: ' + t + ' — the most likely questions for ' + exam + '.')));
    }
    box.scrollLeft = 0;
  }
  function suggest(key, text, fresh) {
    if (S.busy) return;
    const id = S.sugg[key];
    if (!fresh && id && call('openChat', id)) {
      openChat(id);
      toast('Your saved suggestion — opened free, no AI used. Tap 🆕 New set for a different one.');
      return;
    }
    newChat(); setMode('suggest', true);
    S.suggPending = key;
    send(text + (fresh ? ' Give a different set from the last suggestion.' : ''));
  }
  function suggKeyOf(chatId) {
    return Object.keys(S.sugg).find((k) => S.sugg[k] === chatId) || '';
  }

  function setMarks(n) {
    S.marks = n;
    $$('.mk').forEach((b) => b.classList.toggle('on', +b.dataset.m === n));
  }

  // ------------------------------------------------------------------ PDF upload
  function pickPdf() { $('#photoSheet').hidden = true; call('pickPdf'); }
  function clampPage(n) {
    const t = S.pdf.book ? S.pdf.book.pages : 1;
    n = parseInt(n, 10); if (!(n >= 1)) n = 1;
    return Math.min(n, t);
  }
  function goPage(n) {
    if (!S.pdf.book) return;
    n = clampPage(n);
    S.pdf.page = n;
    $('#pgNum').value = n;
    $('#pageWait').hidden = false;
    call('pdfPage', S.pdf.book.id, n);
  }
  function usePages() {
    if (!S.pdf.book) return;
    let a = clampPage($('#pgFrom').value), z = clampPage($('#pgTo').value);
    if (z < a) [a, z] = [z, a];
    if (z - a + 1 > 30) { toast('Pick at most 30 pages at a time'); return; }
    $('#usePages').disabled = true;
    call('attachPdf', S.pdf.book.id, a, z);
  }

  // ------------------------------------------------------------------ settings page
  function keyCard(which) { return document.querySelector('.key-card[data-ai="' + which + '"]'); }
  function showKeyStatus(j) {
    [['claude', j.hasClaude, j.maskedClaude], ['openai', j.hasOpenai, j.maskedOpenai], ['gemini', j.hasKey, j.masked]].forEach(([w, has, masked]) => {
      const st = keyCard(w).querySelector('.status');
      st.className = 'status ' + (has ? 'ok' : 'bad');
      st.textContent = has ? 'Key saved: ' + masked : 'No key yet.';
    });
  }
  // ------------------------------------------------------------------ the teacher that learns the student
  function adaptUi() {
    let a = {};
    try { a = JSON.parse(call('adaptInfo') || '{}'); } catch (e) { a = {}; }
    $$('#adOn button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(a.on !== false)));
    $$('#adStyle button').forEach((b) => b.classList.toggle('on', b.dataset.v === (a.style || 'auto')));
    const li = (t, xs) => xs && xs.length ? '<p><b>' + t + '</b></p><ul>' + xs.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '';
    const box = $('#adInfo');
    if (!box) return;
    const body = li('How you learn', a.how) + li('Topics to work on', a.weak) + li('Recently studied', a.recent);
    box.innerHTML = body || '<p class="small">Nothing learned yet — it starts noticing as you ask questions'
      + (a.n ? ' (' + a.n + ' so far)' : '') + '.</p>';
  }
  function bindAdapt() {
    $$('#adOn button').forEach((b) => { b.onclick = () => { call('adaptSet', 'on', b.dataset.v); adaptUi(); }; });
    $$('#adStyle button').forEach((b) => { b.onclick = () => { call('adaptSet', 'style', b.dataset.v); adaptUi(); }; });
    const r = $('#adReset');
    if (r) r.onclick = () => { call('adaptReset'); adaptUi(); toast('Forgotten. It starts learning again from now.'); };
  }
  // ------------------------------------------------------------------ weak parts → quick tricks
  function trickFor(topic, parts) {
    const prev = S.mode;
    setMode('trick', true);
    send(topic ? 'Give me quick tricks and the formulas in simple words for my weak parts in ' + topic + (parts ? ' (' + parts + ')' : '') + '.'
      : 'Give me a short trick and the formula in simple words for this.');
    setMode(prev, true);
  }
  function renderWeak() {
    const box = $('#weakBox');
    if (!box) return;
    let a = {};
    try { a = JSON.parse(call('adaptInfo') || '{}'); } catch (e) { a = {}; }
    const wl = (a.weakList || []).slice(0, 5);
    box.hidden = !wl.length || a.on === false;
    if (box.hidden) return;
    box.innerHTML = '<p class="small"><b>⚡ Your weak spots</b> — found from your questions, answers and marks. Tap one for quick tricks.</p>'
      + wl.map((w, i) => '<button class="chap weak-chip" data-i="' + i + '"><b>' + esc(w.t) + '</b>'
        + (w.parts ? '<small>' + esc(w.parts) + '</small>' : '') + '</button>').join('')
      + (wl.length > 1 ? '<button class="chap weak-chip all" data-i="all"><b>All of them</b></button>' : '');
    box.querySelectorAll('.weak-chip').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.i === 'all') trickFor(wl.map((w) => w.t + (w.parts ? ' (' + w.parts + ')' : '')).join('; '), '');
        else trickFor(wl[+b.dataset.i].t, wl[+b.dataset.i].parts);
      };
    });
  }

  // ------------------------------------------------------------------ credit saver: what was spent
  function money(x) {
    if (!(x > 0)) return '$0';
    return x < 0.01 ? '$' + x.toFixed(4) : x < 1 ? '$' + x.toFixed(3) : '$' + x.toFixed(2);
  }
  function logHtml(log) {
    if (!log || !log.length) return '';
    const name = (m) => /haiku/.test(m) ? 'Haiku' : /sonnet/.test(m) ? 'Sonnet' : /opus/.test(m) ? 'Opus' : /luna/.test(m) ? 'Luna'
      : /terra/.test(m) ? 'Terra' : /astra/.test(m) ? 'Astra' : /sol/.test(m) ? 'Sol' : m;
    const day = new Date().toDateString();
    let today = 0;
    log.forEach((e) => { if (new Date(e.at).toDateString() === day) today += e.cost || 0; });
    const rows = log.slice(-15).reverse().map((e) => {
      const t = new Date(e.at);
      const when = t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + (t.toDateString() === day ? '' : ' ' + t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));
      const tok = Math.round(((e.in || 0) + (e.cached || 0) + (e.write || 0)) / 100) / 10 + 'k in · ' + Math.round((e.out || 0) / 100) / 10 + 'k out';
      return '<li>' + esc(when) + ' · ' + esc(e.what || 'answer') + ' · ' + (e.ai === 'claude' ? 'Claude ' : 'ChatGPT ') + esc(name(e.model || ''))
        + ' · ' + tok + ' · <b>' + money(e.cost || 0) + '</b>' + (e.ok === false ? ' · <i>failed / stopped — still billed</i>' : '') + '</li>';
    }).join('');
    return '<p><b>Today: ' + money(today) + '</b> — every paid request, newest first:</p><ul class="use-log">' + rows + '</ul>';
  }
  function useUi() {
    const box = $('#useInfo');
    if (!box) return;
    let u = {};
    try { u = JSON.parse(call('usageInfo') || '{}'); } catch (e) { u = {}; }
    const rows = [['claude', 'Claude'], ['openai', 'ChatGPT'], ['gemini', 'Gemini']].filter(([k]) => u[k] && u[k].n)
      .map(([k, n]) => '<li>' + n + ': ' + (k === 'gemini' ? 'free plan' : money(u[k].cost)) + ' · ' + u[k].n + ' answers'
        + (u[k].cached ? ' · ' + Math.round(100 * u[k].cached / Math.max(1, u[k].in)) + '% of input from cache' : '') + '</li>');
    const total = (u.claude ? u.claude.cost || 0 : 0) + (u.openai ? u.openai.cost || 0 : 0);
    box.innerHTML = rows.length || (u.log && u.log.length)
      ? '<p><b>' + esc(u.month || 'This month') + '</b> — spent ' + money(total) + '</p><ul>' + rows.join('') + '</ul>'
        + (u.saved > 0.0001 ? '<p class="small">Saved ≈ ' + money(u.saved) + ' compared with sending everything to Claude Sonnet.</p>' : '')
        + logHtml(u.log)
        + '<p class="small">Worked out from the token counts Claude and ChatGPT send back and their list prices. Compare one line here with the same request in the Claude Console → Logs (or OpenAI → Usage). The console counts days in UTC (5:30 hours behind India) and its balance can take a few minutes to update.</p>'
      : '<p class="small">Nothing spent yet this month.</p>';
  }
  function checkTag(m) {
    const parts = (m.checked || '').split('|');
    const c = parts[0];
    const ed = parts[1] && parts[1].startsWith('edited:') ? ' · final form by ' + (NAMES[parts[1].slice(7)] || 'another AI') : '';
    return checkWord(c) + (checkWord(c) ? ed : '');
  }
  function checkWord(c) {
    const who = NAMES[c.split(':')[1]] || 'another AI';
    if (c.startsWith('ok:')) return ' · ✔ checked by ' + who;
    if (c.startsWith('fixed:')) return ' · ✔ corrected after ' + who + "'s check";
    if (c.startsWith('warn:')) return ' · ⚠️ ' + who + ' found a possible mistake';
    return '';
  }
  function costTag(m) {
    if (m.error) return '';
    if (m.ai === 'gemini') return ' · free';
    return m.cost > 0 ? ' · ' + money(m.cost) : '';
  }

  function pictureAgain() {
    const prev = S.mode;
    setMode('visual', true);
    send('I did not understand this fully. Teach it to me again with pictures.');
    setMode(prev, true);
  }

  function openSettings() {
    adaptUi();
    useUi();
    const j = JSON.parse(call('getKeyInfo') || '{}');
    $$('.key-input').forEach((i) => { i.value = ''; });
    showKeyStatus(j);
    $('#version').textContent = 'Math AI ' + (j.version || '');
    $('#settings').hidden = false;
  }
  function refreshReady() {
    const st = JSON.parse(call('init') || '{}');
    S.hasKey = !!st.hasKey;
    S.keys = { claude: !!st.hasClaude, openai: !!st.hasOpenai, gemini: !!st.hasGemini };
    if (st.settings) { S.settings.ai = st.settings.ai; S.settings.first = st.settings.first; }
    applyLook();
    return st;
  }
  function closeSettings() { $('#settings').hidden = true; refreshReady(); noKeyBanner(); }

  function clearAttachUi() {
    S.attached = false; $('#attach').hidden = true; $('#attachImg').removeAttribute('src');
    $('#attachLabel').textContent = 'Photo added';
  }

  function autoGrow() {
    const i = $('#input'); i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight + 2, window.innerHeight * 0.34) + 'px';
  }

  // ------------------------------------------------------------------ wire up
  function init() {
    const st = JSON.parse(call('init') || '{}');
    Object.assign(S.settings, st.settings || {});
    S.hasKey = !!st.hasKey;
    S.keys = { claude: !!st.hasClaude, openai: !!st.hasOpenai, gemini: !!st.hasGemini };
    applyLook();

    buildTopics();

    $('#menuBtn').onclick = showChats;
    $('#newBtn').onclick = newChat; $('#newBtn2').onclick = newChat;
    $('#setBtn').onclick = openSettings;
    $('#sendBtn').onclick = () => send();
    $('#camBtn').onclick = () => { $('#photoSheet').hidden = false; };
    $('#takePhoto').onclick = () => { $('#photoSheet').hidden = true; call('attach', 'camera'); };
    $('#pickPhoto').onclick = () => { $('#photoSheet').hidden = true; call('attach', 'gallery'); };
    $('#attachX').onclick = () => { call('clearAttach'); clearAttachUi(); };
    $('#pdfBtn').onclick = pickPdf;
    $('#pickPdfPages').onclick = pickPdf;
    $('#pdfBack').onclick = () => { $('#pdfPage').hidden = true; };
    $('#pdfCancel').onclick = () => call('cancelImport');
    $('#prevPg').onclick = () => goPage(S.pdf.page - 1);
    $('#nextPg').onclick = () => goPage(S.pdf.page + 1);
    $('#pgNum').onchange = () => goPage($('#pgNum').value);
    $('#zoomPg').onclick = () => $('#pageBox').classList.toggle('zoom');
    $('#usePages').onclick = usePages;
    $('#pgFrom').onchange = () => {
      const a = clampPage($('#pgFrom').value), z = clampPage($('#pgTo').value);
      $('#pgFrom').value = a; if (z < a || z - a >= 30) $('#pgTo').value = Math.min(a + 29, S.pdf.book ? S.pdf.book.pages : a);
    };
    // swipe left / right on the page to turn it (when not zoomed)
    (function () {
      let x0 = null, y0 = null;
      const box = $('#pageBox');
      box.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
      box.addEventListener('touchend', (e) => {
        if (x0 == null || box.classList.contains('zoom')) { x0 = null; return; }
        const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) goPage(S.pdf.page + (dx < 0 ? 1 : -1));
      }, { passive: true });
    })();
    $('#micBtn').onclick = micTap;
    $('#vCancel').onclick = () => { call('voiceCancel'); voiceUi('off'); };
    $('#vDone').onclick = () => call('voiceStop');
    $('#input').addEventListener('input', autoGrow);
    $$('.mode').forEach((b) => { b.onclick = () => { setMode(b.dataset.mode); if (b.dataset.mode === 'paper') openPaper(); }; });
    bindAdapt();
    let savedPaper = null;
    try {
      const ai = JSON.parse(call('adaptInfo') || '{}');
      savedPaper = ai.paper || null;
      S.sugg = ai.sugg && typeof ai.sugg === 'object' ? ai.sugg : {};
    } catch (e) { savedPaper = null; }
    if (window.Papers) Papers.init({ subj: 'math', saved: savedPaper, remember: (x) => call('adaptSet', 'paper', x), make: (t) => { setMode('paper', true); send(t); } });
    $$('#paperSheet [data-close]').forEach((x) => { x.onclick = () => { $('#paperSheet').hidden = true; }; });
    $('#lvBtn').onclick = openLvSheet;
    $$('#lvSheet .lv-opt').forEach((b) => { b.onclick = () => { setNextLv(b.dataset.lv); $('#lvSheet').hidden = true; }; });
    $$('#lvSheet [data-close]').forEach((x) => { x.onclick = () => { $('#lvSheet').hidden = true; }; });
    $$('.mk').forEach((b) => { b.onclick = () => setMarks(+b.dataset.m); });
    $$('.starter').forEach((b) => {
      b.onclick = () => {
        setMode(b.dataset.mode, true);
        if (b.dataset.marks) setMarks(+b.dataset.marks);
        send(b.dataset.q);
      };
    });
    $$('[data-close]').forEach((el) => {
      el.onclick = () => {
        const w = el.closest('.sheet-wrap, .page');
        if (w.id === 'settings') closeSettings(); else w.hidden = true;
      };
    });

    // settings
    $$('.seg[data-setting]').forEach((seg) => seg.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        S.settings[seg.dataset.setting] = b.dataset.v;
        call('setSetting', seg.dataset.setting, b.dataset.v);
        if (seg.dataset.setting === 'level') buildTopics();
        applyLook();
        refreshReady();
      };
    }));
    $$('.key-card').forEach((card) => {
      const which = card.dataset.ai, input = card.querySelector('.key-input'), st = card.querySelector('.status');
      card.querySelector('[data-k=paste]').onclick = () => { const k = call('pasteKey'); if (k) input.value = k; else toast('Clipboard is empty'); };
      card.querySelector('[data-k=test]').onclick = () => {
        st.className = 'status wait'; st.textContent = 'Testing the key…';
        call('testKey', which, input.value.trim());
      };
      card.querySelector('[data-k=save]').onclick = () => {
        const k = input.value.trim();
        if (k.length < 20) { toast('Paste the whole key first'); return; }
        call('saveKey', which, k);
        refreshReady();
        st.className = 'status ok'; st.textContent = 'Saved ✓ You can start asking now.';
        input.value = '';
      };
      card.querySelector('[data-k=get]').onclick = (e) => call('openUrl', e.currentTarget.dataset.url);
    });
    $('#wipe').onclick = (e) => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to delete every chat'; return; }
      call('deleteAll'); newChat(); toast('All chats deleted');
      delete b.dataset.armed; b.textContent = 'Delete all chats';
    };

    setMode('ask', true);
    renderAll();
    if (st.openChat) openChat(st.openChat);
    if (!S.hasKey) setTimeout(openSettings, 300);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
