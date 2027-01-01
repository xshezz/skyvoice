// The view in setup. One number, the height, decides the mood: at 0 it is a
// cool glass morning low over soft hills, at 1 it is bright daylight above
// white clouds. Everything stays light so navy text reads on top of it.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`;
const smooth = (from, to, x) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
// Sky at the top, middle and horizon, and the color of the nearest peaks.
const light = [
  ["#e1f1ff", "#cfe6ff", "#f4faff", "#bed6f4"],
  ["#e8f6ff", "#d6ecff", "#fafdff", "#c8def8"],
  ["#eef8ff", "#e0f1ff", "#ffffff", "#d2e4fa"],
].map((row) => row.map(hex));
const rows = [
  [330, 130, 0.011, 3],
  [378, 120, 0.0125, 41],
  [428, 108, 0.0105, 87],
  [486, 96, 0.0095, 133],
  [554, 82, 0.008, 211],
].map(([y, tall, rate, seed]) => ({
  y,
  tall,
  heights: Array.from({ length: 241 }, (_, i) => ridge(i * 3 * rate, seed)),
}));
function puff(seed, flat) {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 200;
  const c = canvas.getContext("2d");
  for (const [color, drop] of [
    ["176,206,240", 16],
    ["255,255,255", 0],
  ])
    for (let i = 0; i < 64; i++) {
      const u = hash(seed + i) + hash(seed + i + 99) - 1;
      const x = 210 + u * 165;
      const r = (16 + hash(seed + i * 3) * 36) * (1 - Math.abs(u) * 0.5);
      const y =
        142 - hash(seed + i * 7) * (flat ? 20 : 74) * (1 - Math.abs(u)) + drop;
      const g = c.createRadialGradient(x, y - r * 0.25, 0, x, y, r);
      g.addColorStop(0, `rgba(${color},.52)`);
      g.addColorStop(1, `rgba(${color},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  return canvas;
}
class Sky {
  constructor(canvas) {
    this.canvas = canvas;
    this.height = this.target = 0;
    this.still = matchMedia("(prefers-reduced-motion: reduce)");
    this.clouds = [puff(5), puff(23), puff(61), puff(90, true)];
    this.last = 0;
    document.addEventListener("visibilitychange", () => this.run());
  }
  climb(to) {
    this.from = this.height;
    this.target = to;
    this.began = performance.now();
    this.run();
  }
  run() {
    if (this.frame || document.hidden) return;
    const step = (time) => {
      this.frame = null;
      if (document.hidden) return;
      // 30 frames a second is enough for mist and drifting light.
      if (time - this.last > 30) {
        this.last = time;
        const t = this.still.matches
          ? 1
          : Math.min(1, (time - (this.began ?? 0)) / 1400);
        const ease = 1 - (1 - t) ** 3;
        this.height =
          (this.from ?? 0) + (this.target - (this.from ?? 0)) * ease;
        this.draw(this.still.matches ? 52000 : time);
        if (this.still.matches) return;
      }
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
  draw(time) {
    const { canvas, height: up } = this;
    const ratio = Math.min(2, devicePixelRatio) || 1;
    const width = Math.round(720 * ratio);
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round(596 * ratio);
    }
    const c = canvas.getContext("2d");
    const half = up < 0.5 ? 0 : 1;
    const t = (up - half * 0.5) / 0.5;
    const [top, middle, horizon, ink] = light[half].map((color, i) =>
      mix(color, light[half + 1][i], t),
    );
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    let g = c.createLinearGradient(0, 0, 0, 520);
    g.addColorStop(0, css(top));
    g.addColorStop(0.55, css(middle));
    g.addColorStop(1, css(horizon));
    c.fillStyle = g;
    c.fillRect(0, 0, 720, 600);

    // Soft frosted orbs floating like light through glass.
    for (let i = 0; i < 5; i++) {
      const drift = Math.sin(time / (5200 + i * 700) + i * 1.7) * 42;
      const x = 110 + i * 128 + drift;
      const y = 92 + ((i * 74 + up * 36) % 250);
      const r = 88 + (i % 3) * 26;
      const tint = [
        [255, 255, 255],
        [188, 228, 255],
        [206, 214, 255],
        [170, 224, 255],
        [255, 255, 255],
      ][i];
      const orb = c.createRadialGradient(x, y, 0, x, y, r);
      orb.addColorStop(0, css(tint, 0.5));
      orb.addColorStop(0.55, css(tint, 0.2));
      orb.addColorStop(1, css(tint, 0));
      c.fillStyle = orb;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // A low sun glow behind the glass, brighter in daylight.
    const glow = 300 - up * 70;
    g = c.createRadialGradient(560, glow, 0, 560, glow, 360);
    g.addColorStop(0, css(mix(horizon, [255, 255, 255], 0.7), 0.75));
    g.addColorStop(0.45, css(mix(middle, [255, 255, 255], 0.45), 0.35));
    g.addColorStop(1, css(horizon, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 720, 600);

    // Translucent glass ridges, stacked from pale far hills to nearer ones.
    const fall = smooth(0.68, 1, up);
    for (const [depth, row] of rows.entries()) {
      const y = row.y + up * 26 * depth + fall * (110 + depth * 92);
      const color = mix(
        mix(horizon, middle, 0.4),
        ink,
        [0.22, 0.44, 0.64, 0.82, 0.96][depth],
      );
      c.beginPath();
      c.moveTo(0, 600);
      for (let i = 0; i <= 240; i++)
        c.lineTo(i * 3, y - (row.heights[i] - 0.42) * row.tall * 1.5);
      c.lineTo(720, 600);
      c.closePath();
      g = c.createLinearGradient(0, y - 80, 0, y + 150);
      g.addColorStop(0, css(color, 0.72));
      g.addColorStop(
        1,
        css(mix(color, horizon, depth < 4 ? 0.52 - depth * 0.08 : 0.2), 0.86),
      );
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = css([255, 255, 255], 0.72 - depth * 0.06);
      c.lineWidth = 1.2;
      c.stroke();
      if (depth < 4 && up < 0.92) {
        const drift = ((time / 1000) * (0.4 + depth * 0.35)) % 380;
        c.globalAlpha = 0.24 * (1 - fall);
        c.drawImage(this.clouds[3], drift - 250, y - 78, 560, 150);
        c.drawImage(this.clouds[3], drift + 160, y - 68, 560, 150);
        c.globalAlpha = 1;
      }
    }

    // A bright bank of white cloud rises at the last step.
    const cover = smooth(0.66, 0.98, up);
    if (cover <= 0) return;
    c.globalAlpha = cover;
    for (let r = 0; r < 5; r++)
      for (let i = 0; i < 6; i++) {
        const scale = (0.9 + r * 0.32) * 0.8;
        const x =
          ((i * 190 + r * 83 + (time / 1000) * (2 + r * 2.2)) % 1140) - 330;
        const y = 306 + r * 62 + (1 - cover) * 250;
        c.drawImage(this.clouds[(i + r) % 3], x, y, 420 * scale, 200 * scale);
      }
    c.globalAlpha = 1;
    g = c.createLinearGradient(0, 410, 0, 560);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, `rgba(255,255,255,${0.9 * cover})`);
    c.fillStyle = g;
    c.fillRect(0, 410, 720, 190);
  }
}
