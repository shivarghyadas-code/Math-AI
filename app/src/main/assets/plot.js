/* Math AI — draws exact graphs from ```plot blocks written by the AI.
 *
 *   y = x^3 - 3*x          a curve (up to 4)
 *   x = 2                  a vertical line (asymptote)
 *   point: 1, -2, min      a marked point with an optional label
 *   xrange: -3, 3          optional, numbers or expressions like -2*pi
 *   yrange: -5, 5          optional
 *
 * Expressions are parsed by a small safe parser (no eval). Output is a plain SVG string.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ expression parser
  const FN = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    sec: (v) => 1 / Math.cos(v), cosec: (v) => 1 / Math.sin(v), csc: (v) => 1 / Math.sin(v), cot: (v) => 1 / Math.tan(v),
    asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    acot: (v) => Math.PI / 2 - Math.atan(v), arccot: (v) => Math.PI / 2 - Math.atan(v),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    ln: Math.log, log: Math.log, log10: Math.log10, log2: Math.log2, exp: Math.exp,
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil,
    sign: Math.sign, sgn: Math.sign, frac: (v) => v - Math.floor(v)
  };
  const CONST = { pi: Math.PI, e: Math.E };

  function pow(a, b) {
    if (a >= 0 || Number.isInteger(b)) return Math.pow(a, b);
    // negative base with a fractional power: real root only for odd denominators, e.g. x^(1/3), x^(2/3)
    for (let q = 1; q <= 9; q++) {
      const p = b * q;
      if (Math.abs(p - Math.round(p)) < 1e-9) {
        if (q % 2 === 0) return NaN;
        const r = Math.pow(-a, b);
        return Math.round(p) % 2 === 0 ? r : -r;
      }
    }
    return NaN;
  }

  function tidy(src) {
    return String(src)
      .replace(/\\left|\\right/g, '').replace(/\\cdot|\\times|×|·/g, '*').replace(/\\pi|π/g, 'pi')
      .replace(/[−–]/g, '-').replace(/\*\*/g, '^').replace(/\\(?=[a-z])/gi, '')
      .replace(/[{]/g, '(').replace(/[}]/g, ')').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt')
      .trim();
  }

  function tokens(src) {
    const out = [], re = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([a-z_][a-z0-9_]*)|(.))/giy;
    let m;
    while ((m = re.exec(src)) && m[0] !== '') {
      if (m[1]) out.push({ t: 'n', v: parseFloat(m[1]) });
      else if (m[2]) out.push({ t: 'id', v: m[2].toLowerCase() });
      else if (m[3] && m[3].trim()) out.push({ t: 'op', v: m[3] });
      if (re.lastIndex >= src.length) break;
    }
    return out;
  }

  /** Compiles an expression in x to a function. Throws on bad input. */
  function compile(src) {
    const tk = tokens(tidy(src));
    let i = 0;
    const peek = () => tk[i], next = () => tk[i++];
    const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
    const expect = (v) => { if (!isOp(v)) throw new Error('expected ' + v); i++; };

    function expr() {
      let f = term();
      while (isOp('+') || isOp('-')) {
        const o = next().v, a = f, b = term();
        f = o === '+' ? (x) => a(x) + b(x) : (x) => a(x) - b(x);
      }
      return f;
    }
    function startsFactor() {
      const p = peek();
      return p && (p.t === 'n' || p.t === 'id' || (p.t === 'op' && p.v === '('));
    }
    function term() {
      let f = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) {
          const o = next().v, a = f, b = unary();
          f = o === '*' ? (x) => a(x) * b(x) : (x) => a(x) / b(x);
        } else if (startsFactor()) {          // implicit multiplication: 2x, 3sin(x), (x+1)(x-1)
          const a = f, b = power();
          f = (x) => a(x) * b(x);
        } else return f;
      }
    }
    function unary() {
      if (isOp('-')) { i++; const a = unary(); return (x) => -a(x); }
      if (isOp('+')) { i++; return unary(); }
      return power();
    }
    function power() {
      const a = postfix();
      if (isOp('^')) { i++; const b = unary(); return (x) => pow(a(x), b(x)); }
      return a;
    }
    function postfix() {
      let a = primary();
      while (isOp('!')) {
        i++;
        const g = a;
        a = (x) => { const n = g(x); if (n < 0 || !Number.isInteger(n) || n > 170) return NaN; let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
      }
      return a;
    }
    function primary() {
      const p = next();
      if (!p) throw new Error('unexpected end');
      if (p.t === 'n') return () => p.v;
      if (p.t === 'op' && p.v === '(') { const a = expr(); expect(')'); return a; }
      if (p.t === 'op' && p.v === '|') { const a = expr(); expect('|'); return (x) => Math.abs(a(x)); }
      if (p.t === 'id') {
        if (p.v === 'x') return (x) => x;
        if (p.v in CONST) return () => CONST[p.v];
        if (p.v in FN) {
          const fn = FN[p.v];
          let k = null;                       // sin^2(x)
          if (isOp('^')) { i++; const e = primary(); k = e; }
          let a;
          if (isOp('(')) { i++; a = expr(); expect(')'); } else a = power();   // sin x
          return k ? (x) => pow(fn(a(x)), k(x)) : (x) => fn(a(x));
        }
        throw new Error('unknown name ' + p.v);
      }
      throw new Error('unexpected ' + p.v);
    }
    const f = expr();
    if (i < tk.length) throw new Error('unexpected ' + tk[i].v);
    return f;
  }

  function num(src) {
    const v = compile(src)(0);
    if (!isFinite(v)) throw new Error('bad number ' + src);
    return v;
  }

  // ------------------------------------------------------------------ parsing the block
  function parse(block) {
    const spec = { curves: [], vlines: [], points: [], xr: null, yr: null, piX: false };
    String(block).split(/\n|;/).forEach((raw) => {
      let line = raw.replace(/^\s*[-*•]\s*/, '').replace(/\$/g, '').trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) return;
      let m;
      if ((m = line.match(/^(x|y)\s*(?:range|lim\w*)?\s*:\s*\[?(.+?)\]?$/i)) ||
          (m = line.match(/^(x|y)\s*(?:range|lim\w*)\s*=\s*\[?(.+?)\]?$/i)) ||
          (m = line.match(/^(x|y)\s*=\s*\[(.+)\]$/i))) {
        const parts = m[2].split(/\s*(?:,|\bto\b|\.\.)\s*/);
        if (parts.length === 2) {
          const a = num(parts[0]), b = num(parts[1]);
          if (b > a) {
            if (m[1].toLowerCase() === 'x') { spec.xr = [a, b]; spec.piX = /pi|π/i.test(m[2]); } else spec.yr = [a, b];
          }
        }
        return;
      }
      if ((m = line.match(/^points?\s*:\s*\(?\s*([^,]+?)\s*,\s*([^,)]+?)\s*\)?\s*(?:,\s*(.*))?$/i))) {
        spec.points.push({ x: num(m[1]), y: num(m[2]), label: (m[3] || '').replace(/^["']|["']$/g, '').slice(0, 24) });
        return;
      }
      if ((m = line.match(/^x\s*=\s*([^=]+)$/i))) {
        spec.vlines.push({ x: num(m[1]), src: line });
        return;
      }
      if ((m = line.match(/^(?:y|f\s*\(\s*x\s*\)|g\s*\(\s*x\s*\)|h\s*\(\s*x\s*\))\s*=\s*(.+)$/i)) || (m = [null, line])) {
        if (spec.curves.length >= 4) return;
        const label = /^[a-z]\s*\(\s*x\s*\)\s*=/i.test(line) ? line : 'y = ' + m[1];
        spec.curves.push({ f: compile(m[1]), label: label.replace(/\s+/g, ' ').slice(0, 40) });
      }
    });
    if (!spec.curves.length && !spec.points.length) throw new Error('nothing to plot');
    return spec;
  }

  // ------------------------------------------------------------------ drawing
  function niceStep(span, want) {
    const raw = span / want, p = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / p;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p;
  }
  function fmt(v) {
    if (Math.abs(v) < 1e-10) return '0';
    const a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) return v.toExponential(0).replace('e+', 'e');
    return String(parseFloat(v.toPrecision(4))).replace('-', '−');
  }
  function piLabel(k) {      // k = multiple of pi/2
    if (k === 0) return '0';
    const neg = k < 0, n = Math.abs(k);
    let s = n % 2 === 0 ? (n / 2 === 1 ? 'π' : n / 2 + 'π') : (n === 1 ? 'π/2' : n + 'π/2');
    return (neg ? '−' : '') + s;
  }
  function escX(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  const COLORS = ['#2563eb', '#dc2626', '#16a34a', '#9333ea'];

  function draw(spec) {
    const W = 340, H = 250, L = 34, R = 10, T = 10, B = 24;
    const pw = W - L - R, ph = H - T - B;

    // x range
    let xr = spec.xr;
    if (!xr) {
      if (spec.points.length || spec.vlines.length) {
        const xs = spec.points.map((p) => p.x).concat(spec.vlines.map((v) => v.x), [0]);
        const lo = Math.min(...xs), hi = Math.max(...xs), pad = Math.max(2, (hi - lo) * 0.4);
        xr = [lo - pad, hi + pad];
      } else xr = [-5, 5];
    }
    const N = 700, dx = (xr[1] - xr[0]) / N;
    const data = spec.curves.map((c) => {
      const pts = [];
      for (let k = 0; k <= N; k++) {
        const x = xr[0] + k * dx;
        let y; try { y = c.f(x); } catch (e) { y = NaN; }
        pts.push([x, isFinite(y) ? y : NaN]);
      }
      return pts;
    });

    // y range: robust (ignores asymptote spikes)
    let yr = spec.yr;
    if (!yr) {
      const ys = [];
      data.forEach((pts) => pts.forEach((p) => { if (!isNaN(p[1])) ys.push(p[1]); }));
      spec.points.forEach((p) => ys.push(p.y));
      if (!ys.length) yr = [-5, 5];
      else {
        ys.sort((a, b) => a - b);
        const q = (f) => ys[Math.min(ys.length - 1, Math.max(0, Math.round(f * (ys.length - 1))))];
        let lo = q(0.02), hi = q(0.98);
        spec.points.forEach((p) => { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); });
        if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
        const pad = (hi - lo) * 0.12;
        lo -= pad; hi += pad;
        if (lo > 0 && lo < (hi - lo) * 0.5) lo = -(hi - lo) * 0.06;      // show the x-axis when it is close
        if (hi < 0 && -hi < (hi - lo) * 0.5) hi = (hi - lo) * 0.06;
        yr = [lo, hi];
      }
    }
    const X = (x) => L + (x - xr[0]) / (xr[1] - xr[0]) * pw;
    const Y = (y) => T + (yr[1] - y) / (yr[1] - yr[0]) * ph;
    const ys = yr[1] - yr[0];
    const r1 = (v) => Math.round(v * 10) / 10;

    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" class="plot">';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="white"/>';
    s += '<defs><clipPath id="pc"><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '"/></clipPath></defs>';

    // grid + tick labels
    const ax0 = Math.min(Math.max(X(0), L), L + pw), ay0 = Math.min(Math.max(Y(0), T), T + ph);
    let xticks = [];
    if (spec.piX && (xr[1] - xr[0]) / (Math.PI / 2) <= 16) {
      for (let k = Math.ceil(xr[0] / (Math.PI / 2)); k * Math.PI / 2 <= xr[1] + 1e-9; k++) xticks.push([k * Math.PI / 2, piLabel(k)]);
    } else {
      const st = niceStep(xr[1] - xr[0], 7);
      for (let v = Math.ceil(xr[0] / st) * st; v <= xr[1] + st * 1e-6; v += st) xticks.push([v, fmt(v)]);
    }
    const yst = niceStep(ys, 6), yticks = [];
    for (let v = Math.ceil(yr[0] / yst) * yst; v <= yr[1] + yst * 1e-6; v += yst) yticks.push(v);
    xticks.forEach(([v]) => { s += '<line x1="' + r1(X(v)) + '" y1="' + T + '" x2="' + r1(X(v)) + '" y2="' + (T + ph) + '" stroke="#e5e7eb" stroke-width="1"/>'; });
    yticks.forEach((v) => { s += '<line x1="' + L + '" y1="' + r1(Y(v)) + '" x2="' + (L + pw) + '" y2="' + r1(Y(v)) + '" stroke="#e5e7eb" stroke-width="1"/>'; });
    s += '<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="#cbd5e1" stroke-width="1"/>';
    // axes
    s += '<line x1="' + L + '" y1="' + r1(ay0) + '" x2="' + (L + pw) + '" y2="' + r1(ay0) + '" stroke="#111" stroke-width="1.3"/>';
    s += '<line x1="' + r1(ax0) + '" y1="' + T + '" x2="' + r1(ax0) + '" y2="' + (T + ph) + '" stroke="#111" stroke-width="1.3"/>';
    const lblY = Math.min(H - 6, ay0 + 13);
    xticks.forEach(([v, t]) => {
      if (Math.abs(v) < 1e-12 && X(0) > L + 2 && X(0) < L + pw - 2) return;
      s += '<line x1="' + r1(X(v)) + '" y1="' + r1(ay0 - 3) + '" x2="' + r1(X(v)) + '" y2="' + r1(ay0 + 3) + '" stroke="#111" stroke-width="1"/>';
      s += '<text x="' + r1(X(v)) + '" y="' + r1(lblY) + '" font-size="10" font-family="sans-serif" text-anchor="middle" fill="#374151">' + escX(t) + '</text>';
    });
    const lblX = Math.max(L - 4, Math.min(ax0 - 4, L + pw - 4));
    yticks.forEach((v) => {
      if (Math.abs(v) < yst * 1e-6) return;
      s += '<line x1="' + r1(ax0 - 3) + '" y1="' + r1(Y(v)) + '" x2="' + r1(ax0 + 3) + '" y2="' + r1(Y(v)) + '" stroke="#111" stroke-width="1"/>';
      const tx = ax0 - 4 < L + 14 ? L - 3 : lblX;
      s += '<text x="' + r1(tx) + '" y="' + r1(Y(v) + 3.5) + '" font-size="10" font-family="sans-serif" text-anchor="end" fill="#374151">' + escX(fmt(v)) + '</text>';
    });
    s += '<text x="' + (L + pw - 3) + '" y="' + r1(ay0 - 5) + '" font-size="12" font-style="italic" font-family="serif" text-anchor="end" fill="#111">x</text>';
    s += '<text x="' + r1(ax0 + 5) + '" y="' + (T + 11) + '" font-size="12" font-style="italic" font-family="serif" fill="#111">y</text>';

    // vertical lines
    spec.vlines.forEach((v) => {
      if (v.x < xr[0] || v.x > xr[1]) return;
      s += '<line x1="' + r1(X(v.x)) + '" y1="' + T + '" x2="' + r1(X(v.x)) + '" y2="' + (T + ph) + '" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="5 4"/>';
    });

    // curves (break at gaps and asymptotes)
    s += '<g clip-path="url(#pc)" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">';
    const lo = yr[0] - ys * 2, hi = yr[1] + ys * 2;
    data.forEach((pts, ci) => {
      let d = '', pen = false, prev = null;
      pts.forEach((p) => {
        const y = p[1];
        if (isNaN(y)) { pen = false; prev = null; return; }
        const jump = prev && Math.abs(y - prev[1]) > ys * 1.5 &&
          (y > yr[1] || y < yr[0] || prev[1] > yr[1] || prev[1] < yr[0]);
        const yc = Math.max(lo, Math.min(hi, y));
        if (!pen || jump) d += 'M' + r1(X(p[0])) + ' ' + r1(Y(yc)); else d += 'L' + r1(X(p[0])) + ' ' + r1(Y(yc));
        pen = true; prev = p;
      });
      if (d) s += '<path d="' + d + '" stroke="' + COLORS[ci % 4] + '"/>';
    });
    s += '</g>';

    // points
    spec.points.forEach((p) => {
      if (p.x < xr[0] || p.x > xr[1] || p.y < yr[0] || p.y > yr[1]) return;
      const px = X(p.x), py = Y(p.y);
      s += '<circle cx="' + r1(px) + '" cy="' + r1(py) + '" r="3.5" fill="#111"/>';
      const t = (p.label ? p.label + ' ' : '') + '(' + fmt(p.x) + ', ' + fmt(p.y) + ')';
      const right = px < L + pw * 0.6;
      const ty = py < T + 16 ? py + 15 : py - 7;
      s += '<text x="' + r1(px + (right ? 6 : -6)) + '" y="' + r1(ty) + '" font-size="10.5" font-family="sans-serif" text-anchor="' + (right ? 'start' : 'end') + '" fill="#111" stroke="white" stroke-width="3" paint-order="stroke">' + escX(t) + '</text>';
    });

    // legend
    if (spec.curves.length) {
      const lh = 15, lw = Math.min(pw - 8, 14 + 6.2 * Math.max(...spec.curves.map((c) => c.label.length)));
      s += '<rect x="' + (L + 4) + '" y="' + (T + 4) + '" width="' + r1(lw) + '" height="' + (spec.curves.length * lh + 4) + '" rx="4" fill="white" fill-opacity="0.88" stroke="#e5e7eb"/>';
      spec.curves.forEach((c, k) => {
        const yy = T + 4 + lh * k + 11;
        s += '<line x1="' + (L + 9) + '" y1="' + (yy - 4) + '" x2="' + (L + 19) + '" y2="' + (yy - 4) + '" stroke="' + COLORS[k % 4] + '" stroke-width="2.5"/>';
        s += '<text x="' + (L + 23) + '" y="' + yy + '" font-size="10.5" font-family="sans-serif" fill="#111">' + escX(c.label.replace(/\*/g, '·')) + '</text>';
      });
    }
    s += '</svg>';
    return s;
  }

  /** Returns SVG text, or throws with a short reason. */
  function plot(block) { return draw(parse(block)); }

  window.MathPlot = { plot, compile };
})();
