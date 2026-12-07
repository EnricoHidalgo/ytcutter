// Timeline com régua, tira de quadros, seleção arrastável, zoom (roda do mouse) e mini-mapa.

const NICE = [0.04, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
export const fmt = (s, tenths = 2) => {
  s = Math.max(0, s || 0);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s - h * 3600 - m * 60;
  const sec = r.toFixed(tenths).padStart(tenths ? 3 + tenths : 2, '0');
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + sec;
};

export class Timeline {
  constructor(root, { onSeek, onChange, onScrub }) {
    this.root = root;
    this.onSeek = onSeek; this.onChange = onChange; this.onScrub = onScrub || (() => {});
    root.innerHTML = `
      <div class="tl-ruler"></div>
      <div class="tl-track">
        <div class="tl-strip"></div>
        <div class="tl-shade tl-l"></div><div class="tl-shade tl-r"></div>
        <div class="tl-band"><span class="tl-len"></span>
          <button class="tl-h tl-in" aria-label="Início do trecho"></button>
          <button class="tl-h tl-out" aria-label="Fim do trecho"></button></div>
        <div class="tl-head"><span></span></div>
        <div class="tl-hover"><span></span></div>
      </div>
      <div class="tl-mini"><div class="tl-mini-sel"></div><div class="tl-mini-view"></div></div>`;
    const q = s => root.querySelector(s);
    Object.assign(this, {
      ruler: q('.tl-ruler'), track: q('.tl-track'), strip: q('.tl-strip'), band: q('.tl-band'), len: q('.tl-len'),
      hIn: q('.tl-in'), hOut: q('.tl-out'), head: q('.tl-head'), hover: q('.tl-hover'), shL: q('.tl-l'), shR: q('.tl-r'),
      mini: q('.tl-mini'), miniView: q('.tl-mini-view'), miniSel: q('.tl-mini-sel'),
    });
    this.dur = 0; this.fps = 30; this.in = 0; this.out = 0; this.t = 0; this.v0 = 0; this.v1 = 1; this.whole = false;
    this.thumb = null; this.aspect = 16 / 9; this.thumbTimer = null;
    this.bind();
    new ResizeObserver(() => this.render(true)).observe(this.track);
  }

  load({ duration, fps, thumb, aspect, inPt, outPt }) {
    this.dur = duration; this.fps = fps || 30; this.thumb = thumb || null; this.aspect = aspect || 16 / 9;
    this.in = inPt != null ? inPt : 0;
    this.out = outPt != null ? outPt : Math.min(duration, 10);
    this.v0 = 0; this.v1 = duration; this.t = 0;
    this.strip.innerHTML = '';
    this.render(true);
  }

  get frame() { return 1 / (this.fps || 30); }
  get span() { return Math.max(1e-6, this.v1 - this.v0); }
  x(t) { return ((t - this.v0) / this.span) * this.track.clientWidth; }
  tAt(clientX) {
    const b = this.track.getBoundingClientRect();
    return Math.min(this.dur, Math.max(0, this.v0 + ((clientX - b.left) / b.width) * this.span));
  }
  snap(t) { return Math.round(t / this.frame) * this.frame; }

  setIn(t) { this.in = Math.max(0, Math.min(this.snap(t), this.out - this.frame)); this.changed(); }
  setOut(t) { this.out = Math.min(this.dur, Math.max(this.snap(t), this.in + this.frame)); this.changed(); }
  setRange(a, b) { this.in = Math.max(0, a); this.out = Math.min(this.dur, Math.max(b, a + this.frame)); this.changed(); }
  setWhole(b) { this.whole = b; this.root.classList.toggle('is-whole', b); this.render(); }
  changed() { this.render(); this.onChange(this.in, this.out); }

  setTime(t) {
    this.t = t;
    // durante a reprodução, a janela acompanha o cursor
    if (this.span < this.dur && (t > this.v1 || t < this.v0)) {
      const s = this.span; this.v0 = Math.max(0, Math.min(this.dur - s, t - s * 0.1)); this.v1 = this.v0 + s;
      this.render(true);
    } else this.renderHead();
  }

  zoom(factor, at) {
    const minSpan = Math.max(this.frame * 12, 0.4);
    const s = Math.min(this.dur, Math.max(minSpan, this.span * factor));
    const rel = (at - this.v0) / this.span;
    this.v0 = Math.max(0, Math.min(this.dur - s, at - rel * s)); this.v1 = this.v0 + s;
    this.render(true);
  }
  zoomToSelection() {
    const pad = (this.out - this.in) * 0.15 + this.frame * 4;
    this.v0 = Math.max(0, this.in - pad); this.v1 = Math.min(this.dur, this.out + pad); this.render(true);
  }
  zoomAll() { this.v0 = 0; this.v1 = this.dur; this.render(true); }
  pan(dt) {
    const s = this.span; this.v0 = Math.max(0, Math.min(this.dur - s, this.v0 + dt)); this.v1 = this.v0 + s; this.render(true);
  }

  bind() {
    let drag = null;
    const T = this.track;
    T.addEventListener('pointerdown', e => {
      if (!this.dur || e.button !== 0) return;
      e.preventDefault(); T.setPointerCapture(e.pointerId);
      const t = this.tAt(e.clientX);
      if (!this.whole && e.target === this.hIn) drag = { mode: 'in' };
      else if (!this.whole && e.target === this.hOut) drag = { mode: 'out' };
      else if (!this.whole && (e.target === this.band || e.target === this.len)) drag = { mode: 'maybe-move', x: e.clientX, t0: t, a: this.in, b: this.out };
      else if (e.altKey && !this.whole) { drag = { mode: 'new', a: t }; this.setRange(t, t + this.frame); }
      else { drag = { mode: 'scrub' }; this.onSeek(t); this.setTime(t); }
      this.root.classList.add('is-dragging');
    });
    T.addEventListener('pointermove', e => {
      if (!this.dur) return;
      const t = this.tAt(e.clientX);
      this.hover.style.transform = `translateX(${this.x(t)}px)`;
      this.hover.firstElementChild.textContent = fmt(t);
      if (!drag) return;
      if (drag.mode === 'in') { this.setIn(t); this.onScrub(this.in); }
      else if (drag.mode === 'out') { this.setOut(t); this.onScrub(this.out); }
      else if (drag.mode === 'maybe-move' && Math.abs(e.clientX - drag.x) > 3) drag.mode = 'move';
      if (drag.mode === 'move') {
        const len = drag.b - drag.a;
        const a = Math.max(0, Math.min(this.dur - len, this.snap(drag.a + t - drag.t0)));
        this.in = a; this.out = a + len; this.changed(); this.onScrub(this.in);
      } else if (drag.mode === 'new') {
        this.setRange(Math.min(drag.a, t), Math.max(drag.a, t));
      } else if (drag.mode === 'scrub') { this.onSeek(t); this.setTime(t); }
    });
    const up = e => {
      if (!drag) return;
      if (drag.mode === 'maybe-move') { const t = this.tAt(e.clientX); this.onSeek(t); this.setTime(t); }
      drag = null; this.root.classList.remove('is-dragging');
    };
    T.addEventListener('pointerup', up);
    T.addEventListener('pointercancel', up);
    T.addEventListener('pointerleave', () => this.hover.classList.remove('on'));
    T.addEventListener('pointerenter', () => this.hover.classList.add('on'));

    T.addEventListener('wheel', e => {
      if (!this.dur) return;
      e.preventDefault();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.pan((e.deltaX || e.deltaY) / T.clientWidth * this.span);
      else this.zoom(e.deltaY > 0 ? 1.25 : 0.8, this.tAt(e.clientX));
    }, { passive: false });
    T.addEventListener('dblclick', e => { if (e.target === this.band || e.target === this.len) this.zoomToSelection(); });

    // mini-mapa: arrastar move a janela de zoom
    let mDrag = false;
    const mMove = e => {
      const b = this.mini.getBoundingClientRect(), s = this.span;
      const c = ((e.clientX - b.left) / b.width) * this.dur;
      this.v0 = Math.max(0, Math.min(this.dur - s, c - s / 2)); this.v1 = this.v0 + s; this.render(true);
    };
    this.mini.addEventListener('pointerdown', e => { mDrag = true; this.mini.setPointerCapture(e.pointerId); mMove(e); });
    this.mini.addEventListener('pointermove', e => mDrag && mMove(e));
    this.mini.addEventListener('pointerup', () => (mDrag = false));
  }

  renderHead() {
    if (!this.dur) return;
    const x = this.x(this.t);
    this.head.style.transform = `translateX(${x}px)`;
    this.head.style.visibility = x < -1 || x > this.track.clientWidth + 1 ? 'hidden' : 'visible';
  }

  render(viewChanged) {
    if (!this.dur) return;
    const W = this.track.clientWidth;
    const a = this.whole ? 0 : this.in, b = this.whole ? this.dur : this.out;
    const xa = this.x(a), xb = this.x(b);
    this.band.style.left = xa + 'px';
    this.band.style.width = Math.max(2, xb - xa) + 'px';
    this.shL.style.width = Math.max(0, Math.min(W, xa)) + 'px';
    this.shR.style.left = Math.max(0, Math.min(W, xb)) + 'px';
    this.len.textContent = fmt(b - a);
    this.band.classList.toggle('is-narrow', xb - xa < 70);
    this.renderHead();

    const zoomed = this.span < this.dur - 1e-6;
    this.root.classList.toggle('is-zoomed', zoomed);
    this.miniView.style.left = (this.v0 / this.dur) * 100 + '%';
    this.miniView.style.width = (this.span / this.dur) * 100 + '%';
    this.miniSel.style.left = (a / this.dur) * 100 + '%';
    this.miniSel.style.width = ((b - a) / this.dur) * 100 + '%';

    if (viewChanged) { this.renderRuler(W); this.queueThumbs(); }
  }

  renderRuler(W) {
    const pxPer = W / this.span;
    const step = NICE.find(s => s * pxPer >= 78) || 3600;
    const minor = step / 5;
    let html = '';
    const first = Math.ceil(this.v0 / minor) * minor;
    for (let t = first; t <= this.v1 + 1e-9; t += minor) {
      const major = Math.abs(t / step - Math.round(t / step)) < 1e-6;
      const x = (t - this.v0) * pxPer;
      html += `<i class="${major ? 'mj' : ''}" style="left:${x.toFixed(1)}px">${major ? `<em>${fmt(t, step < 1 ? 2 : 0)}</em>` : ''}</i>`;
    }
    this.ruler.innerHTML = html;
  }

  queueThumbs() {
    if (!this.thumb) return;
    clearTimeout(this.thumbTimer);
    this.thumbTimer = setTimeout(() => this.renderThumbs(), 140);
  }

  renderThumbs() {
    const W = this.track.clientWidth, H = this.track.clientHeight;
    const tw = Math.max(40, H * this.aspect);
    const n = Math.ceil(W / tw);
    const grain = this.span / 40;
    let html = '';
    for (let i = 0; i < n; i++) {
      const t = Math.min(this.dur - 0.3, this.v0 + ((i + 0.5) * tw / W) * this.span);
      if (t > this.dur) break;
      const tq = Math.round(t / grain) * grain;
      html += `<img src="${this.thumb(Math.min(this.dur - 0.05, tq).toFixed(2))}" style="left:${(i * tw).toFixed(1)}px;width:${tw.toFixed(1)}px" alt="" draggable="false" loading="lazy">`;
    }
    this.strip.innerHTML = html;
  }
}
