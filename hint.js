/* Подсказка из QR-точек: квадратики вылетают из маленького QR-кода и складываются в слова.
   Показывается один раз за визит и исчезает от любого касания, само касание при этом срабатывает как обычно. */
const QR = ['1110111', '1010101', '1110011', '0001010', '1101111', '0101001', '1110111'];
export const qrSvg = (dark = '#178a4c') => `<svg viewBox="0 0 7 7" aria-hidden="true">${QR.flatMap((r, y) => [...r].map((c, x) => (c === '1' ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${dark}"/>` : ''))).join('')}</svg>`;
let close = null;
export const dismiss = () => close?.();

/* modal: подсказка по центру поверх размытого экрана; касание мимо только закрывает её и ничего не выбирает */
export function hint(key, text, anchor, calm, modal) {
  try { if (sessionStorage.getItem('qh:' + key)) return; sessionStorage.setItem('qh:' + key, '1'); } catch { /* приватный режим: покажем, просто не запомним */ }
  if (!anchor?.getClientRects().length) return;
  close?.();
  const box = document.createElement('div');
  box.className = 'qh';
  box.setAttribute('role', 'status');
  const hole = document.createElement('div');
  hole.className = modal ? 'qm' : 'qd';
  box.classList.add('wait');
  box.innerHTML = `<i>${qrSvg()}</i><span></span><canvas aria-hidden="true"></canvas>`;
  box.querySelector('span').textContent = text;
  if (modal) { hole.append(box); document.body.append(hole); } else document.body.append(hole, box);
  const r = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  /* Сначала затемняем экран, оставляя светлым только место, куда нажимать */
  if (!modal) {
  Object.assign(hole.style, { left: `${r.left - 6 + scrollX}px`, top: `${r.top - 6 + scrollY}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
  box.style.left = `${Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + scrollX}px`;
  box.style.top = `${Math.max(6, r.top - h / 2) + scrollY}px`;
  }

  let gone = false, raf = 0, timer = 0;
  const hide = () => {
    if (gone) return;
    gone = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    removeEventListener('pointerdown', hide, true);
    close = null;
    box.classList.add('out');
    hole.classList.add('out');
    setTimeout(() => { box.remove(); hole.remove(); }, modal ? 450 : 320);
  };
  close = hide;
  addEventListener('pointerdown', hide, { capture: true, passive: true });
  timer = setTimeout(hide, 8000);
  if (calm) { box.classList.remove('wait'); box.classList.add('done'); return; }

  /* Цели: пиксели текста на месте подписи. Источники: тёмные клетки QR-кода слева */
  const dpr = Math.min(2, devicePixelRatio || 1), cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
  cv.width = w * dpr; cv.height = h * dpr;
  const span = box.querySelector('span'), sr = span.getBoundingClientRect(), br = box.getBoundingClientRect(), ir = box.querySelector('i').getBoundingClientRect();
  const off = document.createElement('canvas'), oc = off.getContext('2d', { willReadFrequently: true });
  off.width = w; off.height = h;
  const st = getComputedStyle(span);
  oc.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
  oc.textBaseline = 'middle';
  oc.fillText(text, sr.left - br.left, sr.top - br.top + sr.height / 2);
  const px = oc.getImageData(0, 0, w, h).data, step = 2, pts = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (px[(y * w + x) * 4 + 3] > 120) pts.push([x, y]);
  const cells = [];
  QR.forEach((row, y) => [...row].forEach((c, x) => c === '1' && cells.push([x, y])));
  const cs = ir.width / 7, ox = ir.left - br.left, oy = ir.top - br.top;
  const parts = pts.map(([x, y]) => {
    const [cx, cy] = cells[(Math.random() * cells.length) | 0];
    return { x, y, sx: ox + (cx + Math.random()) * cs, sy: oy + (cy + Math.random()) * cs, d: (x / w) * 0.45 + Math.random() * 0.12 };
  });
  const T = 820, ease = t => 1 - (1 - t) ** 3; let t0 = 0;
  const frame = now => {
    const p = Math.min(1, (now - t0) / T);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#178a4c';
    for (const q of parts) {
      const k = ease(Math.max(0, Math.min(1, (p - q.d) / (1 - 0.57))));
      if (k <= 0) continue;
      const lift = Math.sin(k * Math.PI) * 10;
      ctx.fillRect(q.sx + (q.x - q.sx) * k, q.sy + (q.y - q.sy) * k - lift, step, step);
    }
    if (p < 1) raf = requestAnimationFrame(frame);
    else box.classList.add('done');
  };
  const go = () => { if (gone) return; box.classList.remove('wait'); t0 = performance.now(); raf = requestAnimationFrame(frame); };
  setTimeout(go, 420);
}
