// render.js — every brush stroke of DRIFTLINE: the nebula backdrop, the
// stars, the ten kinds of planet, the survey ship, the asteroids and the
// anomaly. All of it is drawn from seeded numbers cached on each planet,
// so a world looks the same on every visit and in every screenshot.

import { mulberry32, seedFromString } from './random.js';

// A wide, quiet backdrop: layered nebula washes and three depths of star.
export function makeBackdrop(w, h, seed) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  const rng = mulberry32(seed ^ 0x9e3779b9);
  ctx.fillStyle = '#050810';
  ctx.fillRect(0, 0, w, h);
  const washes = ['#0d1b33', '#14213d', '#1d1030', '#0a2436', '#241228'];
  for (let i = 0; i < 26; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 120 + rng() * 340;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = washes[Math.floor(rng() * washes.length)];
    g.addColorStop(0, c + '55');
    g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let layer = 0; layer < 3; layer++) {
    const n = [240, 150, 80][layer];
    for (let i = 0; i < n; i++) {
      const s = rng();
      ctx.fillStyle = `rgba(255,255,255,${0.25 + s * 0.65})`;
      const size = layer === 2 && s > 0.8 ? 2.2 : 1.1;
      ctx.fillRect(rng() * w, rng() * h, size, size);
    }
  }
  return cv;
}

export function drawStar(ctx, star, x, y, t) {
  const pulse = 1 + Math.sin(t * 0.0016 + x) * 0.05;
  const r = star.radius * pulse;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
  glow.addColorStop(0, star.glow + 'aa');
  glow.addColorStop(0.35, star.glow + '33');
  glow.addColorStop(1, star.glow + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 4.2, y - r * 4.2, r * 8.4, r * 8.4);
  const core = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.45, star.color);
  core.addColorStop(1, star.glow);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Per-planet surface features, generated once and cached on the planet.
function planetArt(planet) {
  if (planet._art) return planet._art;
  const rng = mulberry32(seedFromString(planet.id + planet.type.id));
  const spots = [];
  const n = 5 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    spots.push({ a: rng() * Math.PI * 2, d: rng() * 0.62, r: 0.14 + rng() * 0.3 });
  }
  const bands = 3 + Math.floor(rng() * 3);
  planet._art = { spots, bands };
  return planet._art;
}

export function drawPlanet(ctx, planet, x, y, selected) {
  const r = planet.size;
  const art = planetArt(planet);
  const t = planet.type;
  ctx.save();
  // Soft atmosphere halo.
  const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.5);
  halo.addColorStop(0, t.accent + '30');
  halo.addColorStop(1, t.accent + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  // Body, lit from the upper left.
  const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, t.accent);
  body.addColorStop(0.45, t.base);
  body.addColorStop(1, t.shade);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  if (t.id === 'gas') {
    for (let i = 0; i < art.bands; i++) {
      ctx.fillStyle = i % 2 ? t.shade + '66' : t.accent + '55';
      const by = y - r + ((i + 0.5) * 2 * r) / art.bands;
      ctx.fillRect(x - r, by - r / art.bands / 2, r * 2, r / art.bands);
    }
  } else {
    for (const s of art.spots) {
      ctx.fillStyle = t.id === 'ice' || t.id === 'crystal' ? '#ffffff88' : t.shade + '88';
      ctx.beginPath();
      ctx.arc(x + Math.cos(s.a) * s.d * r, y + Math.sin(s.a) * s.d * r, s.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.id === 'lava') {
      ctx.strokeStyle = '#ffb03c';
      ctx.lineWidth = 1.4;
      for (const s of art.spots.slice(0, 4)) {
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(s.a) * s.d * r, y + Math.sin(s.a) * s.d * r);
        ctx.lineTo(x + Math.cos(s.a + 0.7) * (s.d + 0.25) * r, y + Math.sin(s.a + 0.7) * (s.d + 0.25) * r);
        ctx.stroke();
      }
    }
    if (t.id === 'crystal' || t.id === 'jungle') {
      ctx.strokeStyle = t.accent + 'aa';
      ctx.lineWidth = 1;
      for (const s of art.spots.slice(0, 5)) {
        ctx.strokeRect(x + Math.cos(s.a) * s.d * r - 3, y + Math.sin(s.a) * s.d * r - 3, 6, 6);
      }
    }
  }
  // Night-side shading.
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  if (planet.scanned) {
    ctx.strokeStyle = 'rgba(127, 255, 196, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (selected) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawAnomaly(ctx, x, y, t) {
  const pulse = 1 + Math.sin(t * 0.003) * 0.12;
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 64 * pulse);
  glow.addColorStop(0, 'rgba(216, 160, 255, 0.5)');
  glow.addColorStop(1, 'rgba(216, 160, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-80, -80, 160, 160);
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = `rgba(216, 160, 255, ${0.85 - ring * 0.25})`;
    ctx.lineWidth = 2.5 - ring * 0.6;
    ctx.beginPath();
    const rr = (16 + ring * 11) * pulse;
    const start = t * 0.001 * (ring % 2 ? -1 : 1) + ring;
    ctx.arc(0, 0, rr, start, start + Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.fillStyle = '#f3e8ff';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawShip(ctx, x, y, angle, thrust) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (thrust > 0) {
    const len = 13 + thrust * 12 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-9, 0, -9 - len, 0);
    flame.addColorStop(0, 'rgba(160, 220, 255, 0.95)');
    flame.addColorStop(0.4, 'rgba(255, 170, 60, 0.85)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-9, -3.4);
    ctx.lineTo(-9 - len, 0);
    ctx.lineTo(-9, 3.4);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a slim survey dart, pale nose to dark tail.
  const hull = ctx.createLinearGradient(13, 0, -11, 0);
  hull.addColorStop(0, '#eaf4ff');
  hull.addColorStop(0.5, '#9fb8cc');
  hull.addColorStop(1, '#54687c');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(2, -4.6);
  ctx.lineTo(-8, -8.6);
  ctx.lineTo(-11, -3);
  ctx.lineTo(-11, 3);
  ctx.lineTo(-8, 8.6);
  ctx.lineTo(2, 4.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(5.5, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAsteroid(ctx, rock, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.spin + t * 0.0002 * rock.spinDir);
  ctx.fillStyle = '#6d6257';
  ctx.strokeStyle = '#97897a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const n = rock.points.length;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = rock.radius * rock.points[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawScanRing(ctx, x, y, r, progress) {
  ctx.save();
  ctx.strokeStyle = `rgba(110, 255, 190, ${0.75 * (1 - progress * 0.4)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 255, 190, 0.18)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
