// Canvas 2D sea: rising bubbles, drifting foam, light rays through the
// water, and bursts where hits land. One canvas behind the DOM cards —
// cheap, offline, and it makes the drowned tower feel wet.
'use strict';
const Sea = {
  canvas: null, ctx: null, bubbles: [], bursts: [], frozen: false, frame: 0,
  init(canvas, frozen) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.frozen = !!frozen;
    const rng = makeRng(424242, 7);
    this.bubbles = Array.from({ length: 90 }, () => ({
      x: rng.range(0, 1280), y: rng.range(0, 720), r: rng.range(1, 5),
      speed: rng.range(14, 46) / 60, sway: rng.range(0, 628) / 100,
    }));
    if (this.frozen) { this.drawScene(1.6); return; }
    const loop = () => { this.frame++; this.update(); this.drawScene(this.frame / 60); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  },
  update() {
    for (const b of this.bubbles) {
      b.y -= b.speed; b.sway += 0.02;
      if (b.y < -8) { b.y = 728; b.x = (b.x + 397) % 1280; }
    }
    this.bursts = this.bursts.filter((p) => p.life > 0);
    for (const p of this.bursts) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life--; }
  },
  burst(x, y, color, count) {
    if (this.frozen) return;
    for (let i = 0; i < (count || 22); i++) {
      const angle = (i / (count || 22)) * Math.PI * 2;
      const speed = 1.5 + (i % 5) * 0.8;
      this.bursts.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: 34, color, r: 2 + (i % 3) });
    }
  },
  drawScene(t) {
    const c = this.ctx;
    const grad = c.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#0a3a52'); grad.addColorStop(0.55, '#062a44'); grad.addColorStop(1, '#03182b');
    c.fillStyle = grad; c.fillRect(0, 0, 1280, 720);
    // Drowned tower silhouettes: arches and broken columns.
    c.fillStyle = 'rgba(4, 24, 40, 0.75)';
    for (const [x, w, h] of [[30, 90, 520], [180, 60, 380], [1040, 70, 440], [1160, 95, 560], [560, 54, 300]]) {
      c.fillRect(x, 720 - h, w, h);
      c.beginPath(); c.arc(x + w / 2, 720 - h, w / 2, Math.PI, 0); c.fill();
    }
    c.fillStyle = 'rgba(10, 60, 88, 0.5)';
    c.fillRect(0, 640, 1280, 80);
    // Light rays slanting through the water.
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = 140 + i * 250 + Math.sin(t * 0.4 + i) * 26;
      const ray = c.createLinearGradient(x, 0, x + 130, 720);
      ray.addColorStop(0, 'rgba(140, 230, 255, 0.13)'); ray.addColorStop(1, 'rgba(140, 230, 255, 0)');
      c.fillStyle = ray;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 74, 0); c.lineTo(x + 230, 720); c.lineTo(x + 60, 720); c.fill();
    }
    c.restore();
    // Foam line where the tide breathes.
    c.strokeStyle = 'rgba(191, 243, 255, 0.35)'; c.lineWidth = 2; c.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const y = 636 + Math.sin(x / 90 + t * 1.4) * 5;
      if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
    // Bubbles.
    for (const b of this.bubbles) {
      c.beginPath();
      c.arc(b.x + Math.sin(b.sway) * 6, b.y, b.r, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(191, 243, 255, 0.5)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = 'rgba(191, 243, 255, 0.12)'; c.fill();
    }
    for (const p of this.bursts) {
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fillStyle = p.color; c.globalAlpha = Math.max(0, p.life / 34); c.fill(); c.globalAlpha = 1;
    }
    // Vignette.
    const vig = c.createRadialGradient(640, 360, 420, 640, 360, 820);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = vig; c.fillRect(0, 0, 1280, 720);
  },
};
