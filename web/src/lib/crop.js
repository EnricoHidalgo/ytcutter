// Retângulo de recorte em coordenadas normalizadas (0..1 do quadro).
// ratio() devolve a proporção já convertida para o espaço normalizado (0 = livre).

export function createCrop(layer, { ratio, onChange }) {
  layer.innerHTML = `<span class="crop-shade" data-s="t"></span><span class="crop-shade" data-s="b"></span><span class="crop-shade" data-s="l"></span><span class="crop-shade" data-s="r"></span><div class="crop-box" hidden>
      <span class="third v1"></span><span class="third v2"></span><span class="third h1"></span><span class="third h2"></span>
      <b class="crop-size"></b>
      <i data-h="nw"></i><i data-h="n"></i><i data-h="ne"></i><i data-h="e"></i>
      <i data-h="se"></i><i data-h="s"></i><i data-h="sw"></i><i data-h="w"></i>
    </div>`;
  const box = layer.querySelector('.crop-box');
  const shades = [...layer.querySelectorAll('.crop-shade')];
  const sizeLbl = box.querySelector('.crop-size');
  let rect = null, drag = null, srcW = 1, srcH = 1;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function draw() {
    box.hidden = !rect;
    shades.forEach(el => (el.hidden = !rect));
    if (!rect) return;
    // escurece o que fica fora do recorte
    const pc = v => v * 100 + '%';
    Object.assign(shades[0].style, { left: 0, right: 0, top: 0, height: pc(rect.y) });
    Object.assign(shades[1].style, { left: 0, right: 0, top: pc(rect.y + rect.h), bottom: 0 });
    Object.assign(shades[2].style, { left: 0, width: pc(rect.x), top: pc(rect.y), height: pc(rect.h) });
    Object.assign(shades[3].style, { left: pc(rect.x + rect.w), right: 0, top: pc(rect.y), height: pc(rect.h) });
    Object.assign(box.style, {
      left: rect.x * 100 + '%', top: rect.y * 100 + '%', width: rect.w * 100 + '%', height: rect.h * 100 + '%',
    });
    sizeLbl.textContent = `${Math.round(rect.w * srcW)} × ${Math.round(rect.h * srcH)}`;
  }

  function fit() {
    const r = ratio();
    if (!r) { rect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }; return; }
    let w = 1, h = 1 / r;
    if (h > 1) { h = 1; w = r; }
    rect = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
  }

  const point = e => {
    const b = layer.getBoundingClientRect();
    return { x: clamp((e.clientX - b.left) / b.width, 0, 1), y: clamp((e.clientY - b.top) / b.height, 0, 1) };
  };

  layer.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    const p = point(e);
    const h = e.target.dataset && e.target.dataset.h;
    if (h && rect) {
      drag = { mode: 'size', h, start: { ...rect } };
    } else if (rect && box.contains(e.target)) {
      drag = { mode: 'move', dx: p.x - rect.x, dy: p.y - rect.y };
    } else {
      drag = { mode: 'size', h: 'se', start: { x: p.x, y: p.y, w: 0, h: 0 } };
      rect = { x: p.x, y: p.y, w: 0.001, h: 0.001 };
    }
  });

  layer.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = point(e);
    if (drag.mode === 'move') {
      rect.x = clamp(p.x - drag.dx, 0, 1 - rect.w);
      rect.y = clamp(p.y - drag.dy, 0, 1 - rect.h);
    } else {
      rect = resize(drag.start, drag.h, p, ratio());
    }
    draw();
  });

  const end = () => { if (drag) { drag = null; if (rect && (rect.w < 0.02 || rect.h < 0.02)) fit(); draw(); onChange(); } };
  layer.addEventListener('pointerup', end);
  layer.addEventListener('pointercancel', end);

  // redimensiona mantendo o canto/lado oposto fixo
  function resize(s, h, p, r) {
    const lim = (d, a) => (d > 0 ? 1 - a : a);
    if (h.length === 2) { // canto
      const ax = h.includes('w') ? s.x + s.w : s.x, ay = h.includes('n') ? s.y + s.h : s.y;
      const dx = p.x >= ax ? 1 : -1, dy = p.y >= ay ? 1 : -1;
      let w = Math.min(Math.abs(p.x - ax), lim(dx, ax)), hh = Math.min(Math.abs(p.y - ay), lim(dy, ay));
      if (r) { if (w / hh > r) w = hh * r; else hh = w / r; }
      return { x: dx > 0 ? ax : ax - w, y: dy > 0 ? ay : ay - hh, w, h: hh };
    }
    if (h === 'e' || h === 'w') { // lado vertical
      const ax = h === 'w' ? s.x + s.w : s.x, cy = s.y + s.h / 2, dx = p.x >= ax ? 1 : -1;
      let w = Math.min(Math.abs(p.x - ax), lim(dx, ax)), hh = s.h;
      if (r) { hh = Math.min(w / r, 2 * Math.min(cy, 1 - cy)); w = hh * r; }
      return { x: dx > 0 ? ax : ax - w, y: r ? cy - hh / 2 : s.y, w, h: hh };
    }
    const ay = h === 'n' ? s.y + s.h : s.y, cx = s.x + s.w / 2, dy = p.y >= ay ? 1 : -1; // lado horizontal
    let hh = Math.min(Math.abs(p.y - ay), lim(dy, ay)), w = s.w;
    if (r) { w = Math.min(hh * r, 2 * Math.min(cx, 1 - cx)); hh = w / r; }
    return { x: r ? cx - w / 2 : s.x, y: dy > 0 ? ay : ay - hh, w, h: hh };
  }

  return {
    get rect() { return rect && { ...rect }; },
    set rect(r) { rect = r ? { ...r } : null; draw(); },
    setSource(w, h) { srcW = w || 1; srcH = h || 1; draw(); },
    fit() { fit(); draw(); onChange(); },
    clear() { rect = null; draw(); onChange(); },
    redraw: draw,
  };
}
