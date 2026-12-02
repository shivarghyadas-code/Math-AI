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
  const MODE_TAG = { ask: '', teach: 'Teach me', board: 'Exam answer', quiz: 'Quiz', check: 'Check my work',
    formula: 'Formulas', practice: 'Practice' };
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
  const CHIP_ASK = { teach: 'Teach me ', quiz: 'Quiz me on ', formula: 'Formula sheet for ', practice: 'Practice set on ' };
  const PLACE = {
    ask: 'Ask any maths question…',
    teach: 'Which topic should I teach you?',
    board: 'Which question should I answer for the exam?',
    quiz: 'Pick a topic, or type your answer…',
    check: 'Add a photo of your solution, then send',
    formula: 'Which topic\'s formulas do you need?',
    practice: 'Which topic should I make questions on?'
  };

  const S = {
    chatId: '', msgs: [], mode: 'ask', marks: 3, attached: false, busy: false,
    settings: { lang: 'en', level: 'board', theme: 'light', size: 'm', ai: 'gemini', cmodel: 'sonnet', first: 'claude' }, hasKey: false,
    keys: { claude: false, gemini: false },
    liveEl: null, liveText: '', raf: 0,
    pdf: { list: [], book: null, page: 1, importing: false }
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
  function applyLook() {
    const r = document.documentElement;
    r.classList.toggle('dark', S.settings.theme === 'dark');
    r.classList.remove('fs-s', 'fs-m', 'fs-l'); r.classList.add('fs-' + (S.settings.size || 'm'));
    const cname = 'Claude ' + ({ haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' }[S.settings.cmodel] || '');
    const ai = S.settings.ai === 'claude' ? cname : S.settings.ai === 'both'
      ? (S.settings.first === 'gemini' ? 'Gemini + Claude' : 'Claude + Gemini') : 'Gemini';
    $('#levelLabel').textContent = (LEVEL_SHORT[S.settings.level] || 'Class 11–12')
      + (S.settings.lang === 'bn' ? ' · বাংলা' : '') + ' · ' + ai;
    $('#firstRow').hidden = S.settings.ai !== 'both';
    $('#aiNote').textContent = S.settings.ai === 'claude'
      ? 'Claude answers your questions. Needs a Claude API key with credit.'
      : S.settings.ai === 'gemini'
        ? 'Gemini answers your questions, free, with limits per minute and per day.'
        : 'Both keys work together. The first AI answers. If it can\'t (no credit, free limit used up, server busy), '
          + 'the other answers automatically. Every answer also has a button to ask the other AI too.';
    $('#cmodelNote').textContent = {
      haiku: 'Haiku: cheapest and fastest. Good for quick doubts and quizzes.',
      sonnet: 'Sonnet: best value. Strong at proofs, calculus and long problems.',
      opus: 'Opus: strongest and about twice the price of Sonnet. For the hardest JEE and MSc problems.'
    }[S.settings.cmodel] || '';
    $$('.key-card').forEach((c) => c.classList.toggle('off', S.settings.ai !== 'both' && c.dataset.ai !== S.settings.ai));
    $$('.seg').forEach((seg) => {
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
        + (m.second ? ' · second opinion' : '') + '</div>' : '';
      if (m.error) card.innerHTML = head + '<p>⚠️ ' + esc(m.text) + '</p>';
      else card.innerHTML = head + (m.note ? '<p class="ai-note">' + esc(m.note) + '</p>' : '') + MathRender.render(m.text, false);
      addActs(wrap, m, index);
    }
    return wrap;
  }

  function addActs(wrap, m, index) {
    const a = wrap.querySelector('.acts'); a.innerHTML = '';
    const isLast = index === S.msgs.length - 1;
    const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; a.appendChild(b); };
    if (!m.error) {
      add('Copy', () => { call('copy', m.text); toast('Copied'); });
      add('Share', () => call('share', m.text));
    }
    if (isLast && !S.busy) {
      const other = m.ai === 'claude' ? 'gemini' : m.ai === 'gemini' ? 'claude' : '';
      const asked = S.msgs.slice(lastUserIndex() + 1).some((x) => x.ai === other && !x.error);
      if (other && S.keys[other] && !asked) {
        add('Ask ' + (other === 'claude' ? 'Claude' : 'Gemini') + ' too', () => call('secondOpinion', S.chatId, other));
        a.lastChild.className = 'other';
      }
      add('↻ Try again', () => retry());
    }
  }

  function aiLabel(m) {
    const model = m.model || '';
    if (m.ai === 'claude' || model.startsWith('claude')) {
      const f = (model.match(/claude-([a-z]+)/) || [])[1];
      return 'Claude' + (f ? ' ' + f.charAt(0).toUpperCase() + f.slice(1) : '');
    }
    if (m.ai === 'gemini' || model.startsWith('gemini')) return 'Gemini';
    return '';
  }
  function lastUserIndex() {
    for (let i = S.msgs.length - 1; i >= 0; i--) if (S.msgs[i].role === 'user') return i;
    return -1;
  }

  function renderAll() {
    const box = $('#msgs'); box.innerHTML = '';
    S.msgs.forEach((m, i) => box.appendChild(msgEl(m, i)));
    $('#welcome').hidden = S.msgs.length > 0;
    noKeyBanner();
    scrollDown(true);
  }

  function noKeyBanner() {
    const old = $('.banner'); if (old) old.remove();
    if (S.hasKey) return;
    const b = document.createElement('div'); b.className = 'banner';
    b.innerHTML = '🔑 First add your ' + ({ claude: 'Claude', gemini: 'free Gemini', both: 'Claude or Gemini' }[S.settings.ai] || 'Gemini') + ' key. <button>Open settings</button>';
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
      toast(S.mode === 'check' ? 'Add a photo of your solution first' : 'Type a question first');
      return;
    }
    if (!S.hasKey) { openSettings(); toast('Add your Claude or Gemini key first'); return; }
    if (S.mode === 'check' && !S.attached && text.length < 40) {
      toast('Add a photo of your written solution (📷), or type your full solution');
      return;
    }
    const ok = call('send', S.chatId || '', text, S.mode, S.mode === 'board' ? S.marks : 0);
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
      renderAll();
    },
    onStart(chatId) {
      if (chatId !== S.chatId) return;
      setBusy(true); startLive();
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
      // keep the start of the new answer in view instead of jumping to its end
      const last = $('#msgs').lastElementChild;
      if (last) last.scrollIntoView({ block: 'start' });
    },
    onAttach(dataUrl, label) {
      S.attached = true;
      $('#attachImg').src = dataUrl; $('#attach').hidden = false;
      $('#attachLabel').textContent = label ? '📄 ' + label.charAt(0).toUpperCase() + label.slice(1) : 'Photo added';
      $('#photoSheet').hidden = true;
      if (label) { $('#pdfPage').hidden = true; toast('Pages added. Now type your question, or just send.'); }
      $('#input').focus();
    },
    // ---- PDF books
    onPdfProgress(pct, text) {
      S.pdf.importing = true;
      $('#pdfPage').hidden = false; showLibrary();
      $('#pdfProg').hidden = false; $('#addPdf').disabled = true;
      $('.prog').classList.toggle('unknown', pct < 0);
      $('#pdfBar').style.width = (pct < 0 ? 35 : pct) + '%';
      $('#pdfProgText').textContent = 'Adding the PDF… ' + text;
    },
    onPdfImported(listJson, id) {
      S.pdf.importing = false;
      $('#pdfProg').hidden = true; $('#addPdf').disabled = false;
      S.pdf.list = JSON.parse(listJson || '[]');
      paintLibrary();
      if (id) { toast('PDF added ✓'); openBook(id); }
    },
    onPdfList(listJson) { S.pdf.list = JSON.parse(listJson || '[]'); paintLibrary(); },
    onPdfPage(id, page, dataUrl) {
      if (!S.pdf.book || S.pdf.book.id !== id || page !== S.pdf.page) return;
      $('#pageWait').hidden = true;
      if (dataUrl) { $('#pageImg').src = dataUrl; $('#pageBox').scrollTop = 0; }
    },
    onPdfAttaching(on) {
      const b = $('#usePages'); b.disabled = on; b.textContent = on ? 'Preparing the pages…' : 'Use these pages';
    },
    onVoice(text) {
      $('#micBtn').classList.remove('listening');
      if (!text) return;
      const i = $('#input');
      i.value = (i.value ? i.value.trim() + ' ' : '') + text;
      autoGrow();
    },
    onVoiceEnd() { $('#micBtn').classList.remove('listening'); },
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
      if (!$('#settings').hidden) { closeSettings(); return true; }
      if (!$('#pdfPage').hidden) { pdfBack(); return true; }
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
    const chips = m === 'formula' || m === 'practice' || ((m === 'quiz' || m === 'teach') && !modeRunning(m));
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
  function setMarks(n) {
    S.marks = n;
    $$('.mk').forEach((b) => b.classList.toggle('on', +b.dataset.m === n));
  }

  // ------------------------------------------------------------------ PDF books
  function sizeText(b) {
    return b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : Math.max(1, Math.round(b / 1048576)) + ' MB';
  }
  function openLibrary() {
    $('#photoSheet').hidden = true; $('#drawer').hidden = true;
    S.pdf.list = JSON.parse(call('listPdfs') || '[]');
    showLibrary(); paintLibrary();
    $('#pdfPage').hidden = false;
  }
  function showLibrary() {
    S.pdf.book = null;
    $('#pdfTitle').textContent = 'PDF books';
    $('#pdfLib').hidden = false; $('#pdfReader').hidden = true;
  }
  function paintLibrary() {
    const box = $('#pdfList'); box.innerHTML = '';
    if (!S.pdf.list.length) { box.innerHTML = '<div class="empty">No PDFs yet. Add your first book above.</div>'; return; }
    S.pdf.list.forEach((b) => {
      const row = document.createElement('div'); row.className = 'book';
      row.innerHTML = '<span class="ic">📘</span><button class="t"><b></b><span></span></button><button class="del">Delete</button>';
      row.querySelector('b').textContent = b.name;
      row.querySelector('.t span').textContent = b.pages + ' pages · ' + sizeText(b.size)
        + (b.last > 1 ? ' · last read p. ' + b.last : '');
      row.querySelector('.t').onclick = () => openBook(b.id);
      const del = row.querySelector('.del');
      del.onclick = () => {
        if (!del.dataset.armed) {
          del.dataset.armed = '1'; del.textContent = 'Delete?'; del.style.color = 'var(--bad)';
          setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = 'Delete'; del.style.color = ''; } }, 3000);
          return;
        }
        call('deletePdf', b.id);
      };
      box.appendChild(row);
    });
  }
  function openBook(id) {
    const b = S.pdf.list.find((x) => x.id === id); if (!b) return;
    S.pdf.book = b;
    $('#pdfTitle').textContent = b.name;
    $('#pdfLib').hidden = true; $('#pdfReader').hidden = false;
    $('#pgTotal').textContent = b.pages;
    $('#pageImg').removeAttribute('src');
    goPage(b.last > 0 ? b.last : 1);
  }
  function clampPage(n) {
    const t = S.pdf.book ? S.pdf.book.pages : 1;
    n = parseInt(n, 10); if (!(n >= 1)) n = 1;
    return Math.min(n, t);
  }
  function goPage(n) {
    if (!S.pdf.book) return;
    n = clampPage(n);
    S.pdf.page = n; S.pdf.book.last = n;
    $('#pgNum').value = n; $('#pgFrom').value = n; $('#pgTo').value = n;
    $('#pageWait').hidden = false;
    call('pdfPage', S.pdf.book.id, n);
  }
  function pdfBack() {
    if (S.pdf.book) { showLibrary(); paintLibrary(); } else $('#pdfPage').hidden = true;
  }
  function usePages() {
    if (!S.pdf.book) return;
    let a = clampPage($('#pgFrom').value), z = clampPage($('#pgTo').value);
    if (z < a) [a, z] = [z, a];
    if (z - a + 1 > 10) { toast('Pick at most 10 pages for one question'); return; }
    call('attachPdf', S.pdf.book.id, a, z);
  }

  // ------------------------------------------------------------------ settings page
  function keyCard(which) { return document.querySelector('.key-card[data-ai="' + which + '"]'); }
  function showKeyStatus(j) {
    [['claude', j.hasClaude, j.maskedClaude], ['gemini', j.hasKey, j.masked]].forEach(([w, has, masked]) => {
      const st = keyCard(w).querySelector('.status');
      st.className = 'status ' + (has ? 'ok' : 'bad');
      st.textContent = has ? 'Key saved: ' + masked : 'No key yet.';
    });
  }
  function openSettings() {
    const j = JSON.parse(call('getKeyInfo') || '{}');
    $$('.key-input').forEach((i) => { i.value = ''; });
    showKeyStatus(j);
    $('#version').textContent = 'Math AI ' + (j.version || '');
    $('#settings').hidden = false;
  }
  function refreshReady() {
    const st = JSON.parse(call('init') || '{}');
    S.hasKey = !!st.hasKey;
    S.keys = { claude: !!st.hasClaude, gemini: !!st.hasGemini };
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
    S.keys = { claude: !!st.hasClaude, gemini: !!st.hasGemini };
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
    $('#pdfBtn').onclick = openLibrary;
    $('#pickPdfPages').onclick = openLibrary;
    $('#pdfBack').onclick = pdfBack;
    $('#addPdf').onclick = () => call('pickPdf');
    $('#pdfCancel').onclick = () => call('cancelImport');
    $('#prevPg').onclick = () => goPage(S.pdf.page - 1);
    $('#nextPg').onclick = () => goPage(S.pdf.page + 1);
    $('#pgNum').onchange = () => goPage($('#pgNum').value);
    $('#zoomPg').onclick = () => $('#pageBox').classList.toggle('zoom');
    $('#usePages').onclick = usePages;
    $('#pgFrom').onchange = () => {
      const a = clampPage($('#pgFrom').value), z = clampPage($('#pgTo').value);
      $('#pgFrom').value = a; if (z < a || z - a >= 10) $('#pgTo').value = Math.min(a + 9, S.pdf.book ? S.pdf.book.pages : a);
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
    $('#micBtn').onclick = () => { $('#micBtn').classList.add('listening'); call('voice', S.settings.lang); };
    $('#input').addEventListener('input', autoGrow);
    $$('.mode').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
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
    $$('.seg').forEach((seg) => seg.querySelectorAll('button').forEach((b) => {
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
