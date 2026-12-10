/* Приветствие: фраза держится, пока её читают, потом рассыпается на частицы,
   и из них собираются картинки следующего экрана. Нажатие пропускает ожидание. */
const READ = 2300;   // 10 слов, считая появление
const FLY = 1100;    // весь полёт
const LIMIT = 14000;  // частиц
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function textPoints(words, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const style = getComputedStyle(words[0]);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  for (const word of words) {
    const box = word.getBoundingClientRect(), m = ctx.measureText(word.textContent);
    ctx.save();
    ctx.translate(box.left, box.top + (box.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
    ctx.scale(box.width / m.width, 1);
    ctx.fillText(word.textContent, 0, 0);
    ctx.restore();
  }
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let step = 2; ; step++) {
    const points = [];
    for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) if (data[(y * width + x) * 4 + 3] > 110) points.push([x, y]);
    if (points.length <= LIMIT) return { points, step };
  }
}

/* Путь каждой частицы считает видеокарта: процессор телефона передаёт ей только время */
const VERTEX = `
attribute vec2 from, bend, to; attribute vec3 color; attribute float delay;
uniform vec3 ink; uniform vec2 screen; uniform float p, size, dpr; varying vec4 tint;
void main() {
  float raw = clamp((p - delay) / .6, 0., 1.);
  float t = raw < .5 ? 4. * raw * raw * raw : 1. - pow(2. - 2. * raw, 3.) / 2., u = 1. - t;
  vec2 at = u * u * from + 2. * u * t * bend + t * t * to;
  gl_Position = vec4(at / screen * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = (size * 1.3 + t * 1.8 + sin(t * 3.1416) * 1.6) * dpr;
  tint = vec4(mix(ink, color, smoothstep(0., .5, t)), raw > 0. ? 1. - smoothstep(.78, 1., p) : 0.);
}`;
const FRAGMENT = `
precision mediump float; varying vec4 tint;
void main() {
  float a = tint.a * (1. - smoothstep(.36, .5, distance(gl_PointCoord, vec2(.5))));
  gl_FragColor = vec4(tint.rgb * a, a);
}`;

function setUp(canvas, data, uniforms) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
  if (!gl) throw new Error('нет WebGL');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'шейдер не собрался');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  let offset = 0;
  for (const [name, count] of [['from', 2], ['bend', 2], ['to', 2], ['color', 3], ['delay', 1]]) {
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, count, gl.FLOAT, false, 40, offset);
    offset += count * 4;
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(gl.getUniformLocation(program, 'screen'), uniforms.width, uniforms.height);
  gl.uniform3fv(gl.getUniformLocation(program, 'ink'), uniforms.ink);
  gl.uniform1f(gl.getUniformLocation(program, 'size'), uniforms.size);
  gl.uniform1f(gl.getUniformLocation(program, 'dpr'), uniforms.dpr);
  const time = gl.getUniformLocation(program, 'p');
  return {
    draw(p) { gl.uniform1f(time, p); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, data.length / 10); },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

/* targets: [{ x, y, w, h, color: '#rrggbb' }] – куда слетаются частицы */
function fly(root, targets, onLand) {
  const title = root.querySelector('h1'), left = title.getBoundingClientRect().left;
  const width = innerWidth, height = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  const { points, step } = textPoints([...root.querySelectorAll('.w')], width, height);
  const total = targets.reduce((sum, t) => sum + t.w * t.h, 0);
  const pickTarget = () => {
    let r = Math.random() * total;
    return targets.find(t => (r -= t.w * t.h) <= 0) || targets.at(-1);
  };
  // Цвет темы бывает записан по-разному, поэтому читаем его уже готовым пикселем
  const probe = document.createElement('canvas').getContext('2d');
  probe.fillStyle = getComputedStyle(root).color;
  probe.fillRect(0, 0, 1, 1);
  const ink = [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v / 255);
  const glow = ink[0] + ink[1] + ink[2] > 1.5 ? .35 : 0; // на тёмном фоне частицы светлее
  const data = new Float32Array(points.flatMap(([x, y]) => {
    const t = pickTarget(), angle = Math.random() * Math.PI * 2, far = 40 + Math.random() * 130;
    return [
      x, y, x + Math.cos(angle) * far + width * .08, y + Math.sin(angle) * far - 50,
      t.x + Math.random() * t.w, t.y + Math.random() * t.h,
      ...[1, 3, 5].map(i => parseInt(t.color.slice(i, i + 2), 16) / 255 * (1 - glow) + glow), x / width * .28 + Math.random() * .12
    ];
  }));
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const scene = setUp(canvas, data, { width, height, dpr, size: step, ink });
  root.append(canvas);
  root.classList.add('fly');

  return new Promise(resolve => {
    let start = 0, landed = false;
    requestAnimationFrame(function frame(now) {
      start ||= now;
      const p = Math.min(1, (now - start) / FLY);
      scene.draw(p);
      // Буквы исчезают слева направо ровно там, откуда уже полетели частицы
      const edge = p / .28 * width - left;
      if (edge > width + 30) title.style.visibility = 'hidden';
      else title.style.maskImage = title.style.webkitMaskImage = `linear-gradient(90deg, transparent ${edge - 30}px, #000 ${edge + 30}px)`;
      if (p > .55 && !landed) { landed = true; onLand(); }
      if (p < 1) requestAnimationFrame(frame);
      else { scene.free(); resolve(); }
    });
  });
}

/* getTargets вызывается перед самым полётом: к этому времени экран под заставкой уже готов */
export async function playSplash(root, getTargets, onLand) {
  const skip = new Promise(resolve => {
    root.addEventListener('click', resolve, { once: true });
    addEventListener('keydown', resolve, { once: true });
  });
  const shown = Number(root.querySelector('.w').getAnimations()[0]?.currentTime) || 0;
  await Promise.race([wait(Math.max(0, READ - shown)), skip]);
  let revealed = false;
  const reveal = () => { if (!revealed) { revealed = true; root.classList.add('land'); onLand(); } };
  try {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || 'lite' in document.documentElement.dataset;
    const targets = calm ? [] : getTargets();
    // Свёрнутая вкладка не рисует кадры, поэтому у полёта есть предел по времени
    if (targets.length) await Promise.race([fly(root, targets, reveal), wait(FLY + 1500)]);
  } catch (error) {
    console.warn('Анимация пропущена:', error);
  } finally {
    reveal();
    await wait(200);
    root.remove();
  }
}
