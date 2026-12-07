// game.js — DRIFTLINE's state and rules: where the ship is, what it burns,
// what a scan finds, what a station sells, and how the survey is won or
// lost. Drawing lives in render.js; this file is the game itself.
//
// The survey: chart the Ashfall Reach, recover the three lost chart
// fragments of the First Drift, then fly to the far system whose signal
// answers only to a complete chart — and scan the anomaly waiting there.

import { buildGalaxy, jumpCost, systemBlurb, BASE_JUMP_RANGE, MAP_W, MAP_H } from './world.js';
import { drawStar, drawPlanet, drawAnomaly, drawShip, drawAsteroid, drawScanRing } from './render.js';
import { mulberry32 } from './random.js';

export const UPGRADES = [
  { id: 'engine', name: 'Engine tuning', desc: 'Jumps reach further and burn less fuel.', costs: [40, 70] },
  { id: 'tank', name: 'Auxiliary tank', desc: '+40 maximum fuel.', costs: [35, 60] },
  { id: 'scanner', name: 'Scanner array', desc: 'Scans finish faster, from further away.', costs: [30, 55] },
  { id: 'plating', name: 'Hull plating', desc: '+40 maximum hull, and radiation bites less.', costs: [35, 60] },
];

const WORLD_R = 560; // system-view play radius around the star

export class Game {
  constructor(seed) {
    this.reset(seed);
  }

  reset(seed) {
    this.galaxy = buildGalaxy(seed);
    this.view = 'title';
    this.sysId = 0;
    this.ship = { x: 430, y: 150, vx: 0, vy: 0, angle: -2.2 };
    this.cam = { x: this.ship.x, y: this.ship.y };
    this.fuel = 100;
    this.fuelMax = 100;
    this.hull = 100;
    this.hullMax = 100;
    this.data = 12;
    this.fragments = 0;
    this.scans = 0;
    this.discoveries = 0;
    this.jumps = 0;
    this.sol = 1;
    this.log = [];
    this.selectedSys = null;
    this.hoverSys = null;
    this.nearPlanet = null;
    this.scanTarget = null;
    this.scanProgress = 0;
    this.beam = null;
    this.particles = [];
    this.toast = null;
    this.upgrades = { engine: 0, tank: 0, scanner: 0, plating: 0 };
    this.warnedRadiation = false;
    this.stranded = false;
    this.timeMs = 0;
    this.addLog(`Survey ship DRIFTLINE away from ${this.sys.name} station. The Reach is uncharted.`);
    this.addLog('Recover the 3 lost chart fragments, then answer the far signal.');
  }

  get sys() {
    return this.galaxy.systems[this.sysId];
  }

  jumpRange() {
    return BASE_JUMP_RANGE + this.upgrades.engine * 95;
  }

  effectiveCost(from, to) {
    return Math.ceil(jumpCost(this.galaxy, from, to) * (1 - 0.15 * this.upgrades.engine));
  }

  addLog(text) {
    this.log.push({ sol: Math.floor(this.sol), text });
    if (this.log.length > 60) this.log.shift();
  }

  showToast(text, ms = 2400) {
    this.toast = { text, until: this.timeMs + ms };
  }

  startSurvey() {
    if (this.view === 'title') this.view = 'map';
  }

  // ---- travel ----------------------------------------------------------

  canReach(to) {
    const a = this.sys;
    const b = this.galaxy.systems[to];
    return Math.hypot(a.x - b.x, a.y - b.y) <= this.jumpRange();
  }

  travel(to) {
    if (to === this.sysId) { this.enterSystem(); return true; }
    if (!this.canReach(to)) { this.showToast('Out of engine range — tune the engine or hop closer.'); return false; }
    const cost = this.effectiveCost(this.sysId, to);
    if (this.fuel < cost) { this.showToast(`Not enough fuel: this jump needs ${cost}.`); return false; }
    const from = this.sys;
    this.fuel -= cost;
    this.jumps += 1;
    this.sol += 1;
    this.sysId = to;
    const sys = this.sys;
    sys.visited = true;
    this.warnedRadiation = false;
    // Arrive on the side facing the system we came from.
    const ang = Math.atan2(from.y - sys.y, from.x - sys.x);
    this.ship.x = Math.cos(ang) * 430;
    this.ship.y = Math.sin(ang) * 430;
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.ship.angle = ang + Math.PI;
    this.cam.x = this.ship.x;
    this.cam.y = this.ship.y;
    this.addLog(`Jumped to ${sys.name} (−${cost} fuel). ${systemBlurb(sys)}.`);
    if (sys.hazard === 'radiation') this.addLog('Warning: hard radiation bathes this system. Hull will suffer.');
    if (sys.isAnomaly) this.addLog('The far signal is here — a shape that folds light around itself.');
    this.enterSystem();
    this.checkStranded();
    return true;
  }

  enterSystem() {
    this.view = 'system';
    this.scanTarget = null;
    this.scanProgress = 0;
  }

  openMap() {
    if (this.view === 'system' || this.view === 'station') this.view = 'map';
  }

  // ---- scanning and mining --------------------------------------------

  planetPos(planet) {
    return { x: Math.cos(planet.angle) * planet.orbit, y: Math.sin(planet.angle) * planet.orbit };
  }

  anomalyPos() {
    return { x: 150, y: -190 };
  }

  scanRange() {
    return 78 + this.upgrades.scanner * 26;
  }

  scanTime() {
    return Math.max(0.9, 2.3 - this.upgrades.scanner * 0.55);
  }

  updateScan(dt, scanning) {
    const near = this.nearPlanet;
    if (!scanning || !near) {
      this.scanTarget = null;
      this.scanProgress = 0;
      return;
    }
    if (this.scanTarget !== near) {
      this.scanTarget = near;
      this.scanProgress = 0;
    }
    this.scanProgress += dt / this.scanTime();
    if (this.scanProgress >= 1) {
      this.scanProgress = 0;
      this.scanTarget = null;
      this.completeScan(near);
    }
  }

  completeScan(target) {
    if (target === 'anomaly') {
      if (this.fragments < this.galaxy.fragmentTotal) {
        this.addLog(`The anomaly turns the scan aside. It answers only to a complete chart (${this.fragments}/${this.galaxy.fragmentTotal} fragments).`);
        this.showToast('The signal is sealed. Find the remaining chart fragments.');
        return;
      }
      this.view = 'win';
      this.addLog('The anomaly unfolds: a chart of every road the First Drift ever flew. The Reach is mapped.');
      return;
    }
    const planet = target;
    planet.scanned = true;
    this.scans += 1;
    this.sol += 0.25;
    const t = planet.type;
    let gained = 0;
    if (t.yieldKind === 'survey' || t.yieldKind === 'anomaly') {
      gained = planet.yieldData;
      this.data += gained;
    }
    this.addLog(`Scanned ${planet.name} — ${t.label.toLowerCase()}.${gained ? ` Chart data +${gained}.` : ''}`);
    if (planet.fragment) {
      this.fragments += 1;
      this.data += 20;
      this.addLog(`FOUND: ${planet.discoveryText}. Fragment ${this.fragments} of ${this.galaxy.fragmentTotal} recovered (+20 data).`);
      this.showToast(`Chart fragment ${this.fragments}/${this.galaxy.fragmentTotal} recovered!`, 3400);
      this.burst(this.ship.x, this.ship.y, '#ffd166');
    } else if (planet.hasDiscovery && planet.discoveryText) {
      this.discoveries += 1;
      this.data += 15;
      this.addLog(`Discovery on ${planet.name}: ${planet.discoveryText} (+15 data).`);
      this.showToast('Discovery logged!', 2600);
      this.burst(this.ship.x, this.ship.y, '#7fffc4');
    }
    if (planet.yieldFuel > 0) this.addLog(`${planet.name} holds helium-3 ice — fly close and press F to skim fuel.`);
    if (t.yieldKind === 'ore') this.addLog(`${planet.name} is rich in salvage ore — press F to mine data-worthy salvage.`);
  }

  mine() {
    const planet = this.nearPlanet;
    if (!planet || planet === 'anomaly') return;
    if (!planet.scanned) { this.showToast('Scan it first (hold E).'); return; }
    if (planet.mined) { this.showToast('Nothing left worth taking here.'); return; }
    const t = planet.type;
    if (t.yieldKind === 'helium') {
      const got = Math.min(planet.yieldFuel, this.fuelMax - this.fuel);
      this.fuel += got;
      planet.mined = true;
      this.addLog(`Skimmed helium-3 at ${planet.name}: +${got} fuel.`);
      this.beam = { planet, t: 0.5 };
      this.burst(this.ship.x, this.ship.y, '#a8c8ff');
    } else if (t.yieldKind === 'ore') {
      this.data += planet.yieldData;
      planet.mined = true;
      this.addLog(`Mined salvage at ${planet.name}: +${planet.yieldData} data.`);
      this.beam = { planet, t: 0.5 };
      this.burst(this.ship.x, this.ship.y, '#ffd166');
    } else {
      this.showToast('Nothing here to take — its value was in the charting.');
    }
    this.checkStranded();
  }

  // ---- stations ---------------------------------------------------------

  get atStation() {
    return this.sys.hasStation;
  }

  stationPos() {
    return { x: -230, y: 120 };
  }

  get nearStation() {
    if (!this.atStation) return false;
    const s = this.stationPos();
    return Math.hypot(this.ship.x - s.x, this.ship.y - s.y) < 74;
  }

  dock() {
    if (this.atStation) this.view = 'station';
  }

  undock() {
    if (this.view === 'station') this.view = 'system';
  }

  buyFuel() {
    const room = this.fuelMax - this.fuel;
    if (room <= 0) { this.showToast('Tanks are full.'); return; }
    const want = Math.min(room, this.data * 4);
    if (want <= 0) { this.showToast('No data to trade for fuel.'); return; }
    const cost = Math.ceil(want / 4);
    this.fuel += want;
    this.data -= cost;
    this.addLog(`Traded ${cost} data for ${want} fuel at ${this.sys.name} station.`);
    this.checkStranded();
  }

  buyRepair() {
    const room = this.hullMax - this.hull;
    if (room <= 0) { this.showToast('Hull is whole.'); return; }
    const want = Math.min(room, this.data * 3);
    if (want <= 0) { this.showToast('No data to trade for repairs.'); return; }
    const cost = Math.ceil(want / 3);
    this.hull += want;
    this.data -= cost;
    this.addLog(`Station crew patched the hull: +${Math.round(want)} for ${cost} data.`);
  }

  buyUpgrade(id) {
    const def = UPGRADES.find((u) => u.id === id);
    const level = this.upgrades[id];
    if (!def || level >= def.costs.length) { this.showToast('Already at its best.'); return; }
    const cost = def.costs[level];
    if (this.data < cost) { this.showToast(`Needs ${cost} data.`); return; }
    this.data -= cost;
    this.upgrades[id] += 1;
    if (id === 'tank') this.fuelMax += 40;
    if (id === 'plating') { this.hullMax += 40; this.hull += 40; }
    this.addLog(`Fitted: ${def.name} ${level + 1}. ${def.desc}`);
  }

  // ---- survival ---------------------------------------------------------

  damage(amount, why) {
    this.hull -= amount;
    if (this.hull <= 0) {
      this.hull = 0;
      this.view = 'lost';
      this.addLog(`The DRIFTLINE broke up (${why}). The Reach keeps its secrets.`);
    }
  }

  checkStranded() {
    if (this.fuel > 0 || this.view === 'win' || this.view === 'lost') { this.stranded = false; return; }
    if (this.atStation) { this.stranded = false; return; }
    const skimLeft = this.sys.planets.some((p) => p.type.yieldKind === 'helium' && !p.mined);
    this.stranded = !skimLeft;
  }

  emergencyTow() {
    if (!this.stranded && this.fuel > 0) return;
    let best = null;
    let bestD = Infinity;
    for (const s of this.galaxy.systems) {
      if (!s.hasStation) continue;
      const d = Math.hypot(s.x - this.sys.x, s.y - this.sys.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    const fee = Math.floor(this.data * 0.3);
    this.data -= fee;
    this.sysId = best.id;
    best.visited = true;
    this.fuel = 25;
    this.ship.x = 430;
    this.ship.y = 150;
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.stranded = false;
    this.addLog(`A tow barge hauled the DRIFTLINE to ${best.name} station (fee: ${fee} data). Tanks at 25.`);
    this.enterSystem();
  }

  burst(x, y, color) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 24 + Math.random() * 70;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.7 + Math.random() * 0.5, color, size: 1.5 + Math.random() * 2,
      });
    }
  }

  // ---- per-frame update -------------------------------------------------

  rocks() {
    const sys = this.sys;
    if (sys.hazard !== 'asteroids') return [];
    if (!sys._rocks) {
      const rng = mulberry32(this.galaxy.seed ^ (sys.id * 7919 + 13));
      sys._rocks = [];
      for (let i = 0; i < 15; i++) {
        const points = [];
        for (let j = 0; j < 8; j++) points.push(0.68 + rng() * 0.5);
        sys._rocks.push({
          orbit: 265 + rng() * 165,
          angle: rng() * Math.PI * 2,
          speed: (0.014 + rng() * 0.02) * (rng() < 0.5 ? 1 : -1),
          radius: 9 + rng() * 13,
          points,
          spin: rng() * Math.PI * 2,
          spinDir: rng() < 0.5 ? 1 : -1,
        });
      }
    }
    return sys._rocks;
  }

  update(dt, input, view) {
    this.timeMs += dt * 1000;
    if (this.view === 'system') this.updateSystem(dt, input);
    else if (this.view === 'map') this.updateMap(input, view);
    if (this.beam) {
      this.beam.t -= dt;
      if (this.beam.t <= 0) this.beam = null;
    }
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  updateSystem(dt, input) {
    const ship = this.ship;
    const sys = this.sys;
    for (const planet of sys.planets) planet.angle += planet.speed * dt * 3;

    // Thrust and drift.
    const thrust = input.thrustVector();
    const boosting = input.down('ShiftLeft') || input.down('ShiftRight');
    let thrusting = 0;
    if ((thrust.x !== 0 || thrust.y !== 0) && this.fuel > 0) {
      const accel = boosting ? 285 : 155;
      ship.vx += thrust.x * accel * dt;
      ship.vy += thrust.y * accel * dt;
      this.fuel = Math.max(0, this.fuel - (boosting ? 3.4 : 1.15) * dt);
      thrusting = boosting ? 1.4 : 1;
      if (Math.random() < 0.5) {
        this.particles.push({
          x: ship.x - Math.cos(ship.angle) * 12, y: ship.y - Math.sin(ship.angle) * 12,
          vx: -ship.vx * 0.2 + (Math.random() - 0.5) * 14, vy: -ship.vy * 0.2 + (Math.random() - 0.5) * 14,
          life: 0.4, color: 'rgba(150,200,255,0.8)', size: 1.6,
        });
      }
      if (this.fuel === 0) this.checkStranded();
    }
    this.thrusting = thrusting;
    ship.vx *= Math.exp(-0.5 * dt);
    ship.vy *= Math.exp(-0.5 * dt);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 265) {
      ship.vx = (ship.vx / speed) * 265;
      ship.vy = (ship.vy / speed) * 265;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (speed > 14) {
      const target = Math.atan2(ship.vy, ship.vx);
      let diff = target - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += diff * Math.min(1, dt * 9);
    }
    // The Reach thins out: a soft wall at the play radius.
    const fromStar = Math.hypot(ship.x, ship.y);
    if (fromStar > WORLD_R) {
      const nx = ship.x / fromStar;
      const ny = ship.y / fromStar;
      ship.x = nx * WORLD_R;
      ship.y = ny * WORLD_R;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot > 0) { ship.vx -= dot * nx; ship.vy -= dot * ny; }
      if (!this.edgeToastAt || this.timeMs - this.edgeToastAt > 6000) {
        this.edgeToastAt = this.timeMs;
        this.showToast('Open dark beyond this. Turn back.', 1800);
      }
    }
    this.cam.x += (ship.x - this.cam.x) * Math.min(1, dt * 5);
    this.cam.y += (ship.y - this.cam.y) * Math.min(1, dt * 5);

    // Heat near the star.
    this.heat = fromStar < sys.star.radius + 52;
    if (this.heat) this.damage(6.5 * dt, 'burned up in the corona');
    if (sys.hazard === 'radiation' && this.view === 'system') {
      this.damage(0.85 * (1 - 0.3 * this.upgrades.plating) * dt, 'cooked by radiation');
    }
    if (this.view !== 'system') return; // damage may have ended the run

    // Asteroid collisions.
    this.hitCooldown = Math.max(0, (this.hitCooldown || 0) - dt);
    for (const rock of this.rocks()) {
      rock.angle += rock.speed * dt;
      const rx = Math.cos(rock.angle) * rock.orbit;
      const ry = Math.sin(rock.angle) * rock.orbit;
      if (this.hitCooldown <= 0 && Math.hypot(ship.x - rx, ship.y - ry) < rock.radius * 0.92 + 11) {
        this.hitCooldown = 1.2;
        this.damage(8, 'holed by an asteroid');
        const nx = (ship.x - rx) / (Math.hypot(ship.x - rx, ship.y - ry) || 1);
        const ny = (ship.y - ry) / (Math.hypot(ship.x - rx, ship.y - ry) || 1);
        ship.vx = nx * 150;
        ship.vy = ny * 150;
        this.showToast('Hull breach! Asteroid strike (−8 hull).', 2000);
        this.burst(ship.x, ship.y, '#ff9a3c');
        if (this.view !== 'system') return;
      }
    }

    // What is close enough to work on?
    this.nearPlanet = null;
    let bestD = Infinity;
    for (const planet of sys.planets) {
      const pos = this.planetPos(planet);
      const d = Math.hypot(ship.x - pos.x, ship.y - pos.y) - planet.size;
      if (d < this.scanRange() && d < bestD) { bestD = d; this.nearPlanet = planet; }
    }
    if (sys.isAnomaly) {
      const ap = this.anomalyPos();
      const d = Math.hypot(ship.x - ap.x, ship.y - ap.y);
      if (d < this.scanRange() + 26 && d - 20 < bestD) this.nearPlanet = 'anomaly';
    }

    const scanning = input.down('KeyE') || this.touchScan;
    this.updateScan(dt, scanning && this.nearPlanet && (this.nearPlanet === 'anomaly' || !this.nearPlanet.scanned));
    if (input.pressed('KeyF') || this.touchMine) { this.touchMine = false; this.mine(); }
    if ((input.pressed('KeyB') || this.touchDock) && this.nearStation) { this.touchDock = false; this.dock(); }
    if (input.pressed('KeyT') && this.stranded) this.emergencyTow();
    if (input.pressed('KeyM') || input.pressed('Escape')) this.openMap();
  }

  fitMap(w, h) {
    const scale = Math.min((w - 36) / MAP_W, (h - 36) / MAP_H);
    return { scale, ox: (w - MAP_W * scale) / 2, oy: (h - MAP_H * scale) / 2 };
  }

  updateMap(input, view) {
    const t = this.fitMap(view.w, view.h);
    const wx = (input.pointer.x - t.ox) / t.scale;
    const wy = (input.pointer.y - t.oy) / t.scale;
    this.hoverSys = null;
    for (const s of this.galaxy.systems) {
      if (Math.hypot(s.x - wx, s.y - wy) < 26 / t.scale + 8) { this.hoverSys = s.id; break; }
    }
    for (const click of input.takeClicks()) {
      const cx = (click.x - t.ox) / t.scale;
      const cy = (click.y - t.oy) / t.scale;
      for (const s of this.galaxy.systems) {
        if (Math.hypot(s.x - cx, s.y - cy) < 30 / t.scale + 8) {
          if (this.selectedSys === s.id) this.travel(s.id);
          else this.selectedSys = s.id;
          break;
        }
      }
    }
    if (input.pressed('Enter') && this.selectedSys !== null) this.travel(this.selectedSys);
    if (input.pressed('KeyB') && this.atStation) this.dock();
  }

  // ---- drawing ------------------------------------------------------------

  drawMap(ctx, w, h, backdrop) {
    ctx.drawImage(backdrop, 0, 0, w, h);
    const t = this.fitMap(w, h);
    const px = (x) => t.ox + x * t.scale;
    const py = (y) => t.oy + y * t.scale;
    const cur = this.sys;
    // Reachable neighbours and the range ring.
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px(cur.x), py(cur.y), this.jumpRange() * t.scale, 0, Math.PI * 2);
    ctx.stroke();
    for (const s of this.galaxy.systems) {
      if (s.id === cur.id || !this.canReach(s.id)) continue;
      ctx.strokeStyle = 'rgba(120, 200, 255, 0.13)';
      ctx.beginPath();
      ctx.moveTo(px(cur.x), py(cur.y));
      ctx.lineTo(px(s.x), py(s.y));
      ctx.stroke();
    }
    for (const s of this.galaxy.systems) {
      const x = px(s.x);
      const y = py(s.y);
      const isCur = s.id === cur.id;
      const isSel = s.id === this.selectedSys;
      const isHov = s.id === this.hoverSys;
      if (s.isAnomaly) {
        ctx.strokeStyle = 'rgba(216, 160, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, 10 + Math.sin(this.timeMs * 0.004) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = s.star.color;
      ctx.beginPath();
      ctx.arc(x, y, isCur ? 6.5 : 4.6, 0, Math.PI * 2);
      ctx.fill();
      if (s.hasStation) {
        ctx.strokeStyle = 'rgba(160, 230, 255, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isSel || isHov) {
        ctx.strokeStyle = isSel ? '#ffd166' : 'rgba(255,255,255,0.55)';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (isCur) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText('▲ DRIFTLINE', x + 10, y - 8);
      }
      if (s.visited || s.hasStation || isSel || isHov || s.isAnomaly) {
        ctx.fillStyle = isSel || isHov ? '#ffe9b0' : 'rgba(220, 232, 255, 0.85)';
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(s.isAnomaly ? 'the far signal' : s.name, x + 9, y + 4);
      }
    }
  }

  drawSystem(ctx, w, h, backdrop, t) {
    // Parallax backdrop.
    const bx = -((this.cam.x * 0.22) % w);
    const by = -((this.cam.y * 0.22) % h);
    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        ctx.drawImage(backdrop, bx + ix * w, by + iy * h, w, h);
      }
    }
    const sys = this.sys;
    ctx.save();
    ctx.translate(w / 2 - this.cam.x, h / 2 - this.cam.y);
    // Orbit guides.
    ctx.strokeStyle = 'rgba(150, 180, 230, 0.10)';
    ctx.lineWidth = 1;
    for (const planet of sys.planets) {
      ctx.beginPath();
      ctx.arc(0, 0, planet.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawStar(ctx, sys.star, 0, 0, t);
    // Station.
    if (sys.hasStation) {
      const s = this.stationPos();
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(t * 0.0004);
      ctx.strokeStyle = '#a8c8dd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-t * 0.0011);
      ctx.strokeStyle = '#6d8aa0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if ((t % 1600) < 800) {
        ctx.fillStyle = '#7fffc4';
        ctx.fillRect(s.x - 1.5, s.y - 26, 3, 3);
      }
      ctx.fillStyle = 'rgba(220, 240, 255, 0.8)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`${sys.name} station`, s.x - 34, s.y + 34);
    }
    // Asteroids.
    for (const rock of this.rocks()) {
      const rx = Math.cos(rock.angle) * rock.orbit;
      const ry = Math.sin(rock.angle) * rock.orbit;
      drawAsteroid(ctx, rock, rx, ry, t);
    }
    // The anomaly.
    if (sys.isAnomaly) {
      const ap = this.anomalyPos();
      drawAnomaly(ctx, ap.x, ap.y, t);
      ctx.fillStyle = 'rgba(240, 225, 255, 0.9)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('the far signal', ap.x - 32, ap.y + 52);
    }
    // Planets.
    for (const planet of sys.planets) {
      const pos = this.planetPos(planet);
      drawPlanet(ctx, planet, pos.x, pos.y, this.nearPlanet === planet);
      ctx.fillStyle = planet.scanned ? 'rgba(200, 255, 220, 0.85)' : 'rgba(210, 225, 245, 0.6)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(planet.name, pos.x - planet.size, pos.y + planet.size + 14);
    }
    // Mining beam.
    if (this.beam) {
      const pos = this.planetPos(this.beam.planet);
      ctx.strokeStyle = `rgba(255, 209, 102, ${this.beam.t * 1.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.ship.x, this.ship.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
    // Particles.
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    // Ship and scan ring.
    drawShip(ctx, this.ship.x, this.ship.y, this.ship.angle, this.thrusting || 0);
    if (this.scanTarget && this.scanProgress > 0) {
      const target = this.scanTarget === 'anomaly' ? this.anomalyPos() : this.planetPos(this.scanTarget);
      drawScanRing(ctx, target.x, target.y, (this.scanTarget === 'anomaly' ? 34 : this.scanTarget.size + 16), this.scanProgress);
    }
    ctx.restore();
    // Heat vignette.
    if (this.heat) {
      const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
      g.addColorStop(0, 'rgba(255, 90, 30, 0)');
      g.addColorStop(1, 'rgba(255, 90, 30, 0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
