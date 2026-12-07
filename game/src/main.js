// main.js — DRIFTLINE's boot and cockpit wiring: canvas sizing, the frame
// loop, and every DOM panel (figures, context, station, log, prompts).
// The rules live in game.js; this file only shows them and relays clicks.

import { Game, UPGRADES } from './game.js';
import { Input } from './input.js';
import { makeBackdrop } from './render.js';
import { applyShot } from './shots.js';
import { seedFromString } from './random.js';
import { systemBlurb } from './world.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = params.get('seed');
const seed = seedParam !== null
  ? (Number.isNaN(Number(seedParam)) ? seedFromString(seedParam) : Number(seedParam))
  : Math.floor(Math.random() * 1e9);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const backdrop = makeBackdrop(1600, 1000, seed);

let game = new Game(seed);
if (shotName) applyShot(game, shotName);
window.__driftline = { get game() { return game; }, input };

const el = (id) => document.getElementById(id);
const hud = {
  fuelFill: el('fuel-fill'), fuelNum: el('fuel-num'),
  hullFill: el('hull-fill'), hullNum: el('hull-num'),
  dataNum: el('data-num'), fragNum: el('frag-num'), solNum: el('sol-num'),
  logList: el('log-list'), ctx: el('context-panel'), ctxTitle: el('ctx-title'),
  ctxBody: el('ctx-body'), ctxCost: el('ctx-cost'), btnJump: el('btn-jump'),
  station: el('station-panel'), stationTitle: el('station-title'),
  upgrades: el('upgrade-list'), prompt: el('prompt-line'), toast: el('toast'),
  title: el('title-screen'), end: el('end-screen'),
  btnDock: el('btn-dock'), btnTow: el('btn-tow'),
};
el('seed-line').textContent = `Survey seed #${seed} — a fresh Reach is generated for every captain.`;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- buttons -------------------------------------------------------------
el('btn-begin').addEventListener('click', () => game.startSurvey());
el('btn-again').addEventListener('click', () => {
  game = new Game(Math.floor(Math.random() * 1e9));
});
el('btn-map').addEventListener('click', () => {
  if (game.view === 'system' || game.view === 'station') game.openMap();
  else if (game.view === 'map') game.enterSystem();
});
hud.btnJump.addEventListener('click', () => {
  if (game.selectedSys !== null) game.travel(game.selectedSys);
});
hud.btnDock.addEventListener('click', () => game.dock());
hud.btnTow.addEventListener('click', () => game.emergencyTow());
el('btn-fuel').addEventListener('click', () => game.buyFuel());
el('btn-repair').addEventListener('click', () => game.buyRepair());
el('btn-depart').addEventListener('click', () => game.undock());
hud.upgrades.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-upgrade]');
  if (btn) game.buyUpgrade(btn.dataset.upgrade);
});

// Touch buttons: hold to scan, tap to take, tap to toggle the map.
const tc = el('touch-controls');
if (window.matchMedia('(pointer: coarse)').matches) tc.hidden = false;
const hold = (id, on, off) => {
  const node = el(id);
  node.addEventListener('touchstart', (e) => { e.preventDefault(); on(); }, { passive: false });
  node.addEventListener('touchend', (e) => { e.preventDefault(); off && off(); }, { passive: false });
};
hold('tc-scan', () => { game.touchScan = true; }, () => { game.touchScan = false; });
hold('tc-mine', () => { game.touchMine = true; });
hold('tc-map', () => {
  if (game.view === 'system') game.openMap();
  else if (game.view === 'map') game.enterSystem();
});

// ---- HUD refresh -----------------------------------------------------------

let lastLogKey = '';
let lastStationKey = '';
let endShownFor = '';

function refreshLog() {
  const key = `${game.log.length}|${game.log.length ? game.log[game.log.length - 1].text : ''}`;
  if (key === lastLogKey) return;
  lastLogKey = key;
  hud.logList.innerHTML = game.log
    .map((entry) => `<li class="${/FOUND|Discovery/.test(entry.text) ? 'found' : ''}"><span class="sol">Sol ${entry.sol}</span>${entry.text}</li>`)
    .join('');
  hud.logList.parentElement.scrollTop = hud.logList.parentElement.scrollHeight;
  hud.logList.scrollTop = hud.logList.scrollHeight;
}

function planetCard(planet) {
  const t = planet.type;
  if (!planet.scanned) {
    return {
      title: `Unscanned world — ${planet.name}`,
      body: 'Hold E to run the survey scanner. Every charted world pays data; some hold more.',
      cost: '',
    };
  }
  let body = `${t.label}. `;
  if (planet.fragment) body += 'A lost chart fragment sleeps here — already recovered. ';
  else if (planet.hasDiscovery && planet.discoveryText) body += `Noted: ${planet.discoveryText}. `;
  if (t.yieldKind === 'helium') body += planet.mined ? 'Helium-3 skimmed dry.' : `Helium-3 ice: +${planet.yieldFuel} fuel waiting (F).`;
  else if (t.yieldKind === 'ore') body += planet.mined ? 'Salvage holds emptied.' : `Salvage ore worth ${planet.yieldData} data (F).`;
  else body += 'Its value was in the charting.';
  return { title: `${planet.name} — ${t.label}`, body, cost: '' };
}

function refreshContext() {
  const view = game.view;
  if (view === 'map') {
    hud.ctx.hidden = false;
    const sel = game.selectedSys !== null ? game.galaxy.systems[game.selectedSys] : null;
    if (!sel) {
      hud.ctxTitle.textContent = `${game.sys.name} — current system`;
      hud.ctxBody.textContent = `${systemBlurb(game.sys)}. Click any system to plot a course; click it again (or press Enter) to jump. Ringed systems hold stations.`;
      hud.ctxCost.textContent = '';
      hud.btnJump.hidden = true;
    } else if (sel.id === game.sysId) {
      hud.ctxTitle.textContent = sel.name;
      hud.ctxBody.textContent = `${systemBlurb(sel)}. You are here — click again to drop into the system.`;
      hud.ctxCost.textContent = '';
      hud.btnJump.hidden = false;
      hud.btnJump.textContent = 'Enter system';
    } else {
      const cost = game.effectiveCost(game.sysId, sel.id);
      const scannedCount = sel.planets.filter((p) => p.scanned).length;
      hud.ctxTitle.textContent = sel.name;
      hud.ctxBody.textContent = `${systemBlurb(sel)}.${sel.visited ? ` Visited — ${scannedCount}/${sel.planets.length} worlds charted.` : ' Unvisited.'}`;
      hud.ctxCost.textContent = game.canReach(sel.id)
        ? (game.fuel >= cost ? `Jump cost: ${cost} fuel` : `Jump cost: ${cost} fuel — tanks too low`)
        : 'Beyond engine range — hop closer, or tune the engine at a station.';
      hud.btnJump.hidden = false;
      hud.btnJump.textContent = `Jump to ${sel.name}`;
    }
    return;
  }
  if (view === 'system') {
    hud.ctx.hidden = false;
    if (game.nearPlanet === 'anomaly') {
      hud.ctxTitle.textContent = 'The far signal';
      hud.ctxBody.textContent = game.fragments >= game.galaxy.fragmentTotal
        ? 'The chart is whole. Hold E and let it answer.'
        : `It turns every scan aside. It answers only to a complete chart (${game.fragments}/${game.galaxy.fragmentTotal} fragments).`;
      hud.ctxCost.textContent = '';
    } else if (game.nearPlanet) {
      const card = planetCard(game.nearPlanet);
      hud.ctxTitle.textContent = card.title;
      hud.ctxBody.textContent = card.body;
      hud.ctxCost.textContent = card.cost;
    } else {
      const sys = game.sys;
      const scannedCount = sys.planets.filter((p) => p.scanned).length;
      hud.ctxTitle.textContent = `${sys.name} — ${sys.star.kind}`;
      hud.ctxBody.textContent = `${systemBlurb(sys)}. Worlds charted: ${scannedCount}/${sys.planets.length}.${sys.hasStation ? ' A station orbits here (fly to it, press B).' : ''}`;
      hud.ctxCost.textContent = game.heat ? '⚠ CORONA — the hull is burning. Pull away!' : '';
    }
    return;
  }
  hud.ctx.hidden = true;
}

function refreshStation() {
  if (game.view !== 'station') { hud.station.hidden = true; lastStationKey = ''; return; }
  hud.station.hidden = false;
  const key = `${game.data}|${game.fuel}|${game.hull}|${Object.values(game.upgrades).join(',')}`;
  if (key === lastStationKey) return;
  lastStationKey = key;
  hud.stationTitle.textContent = `${game.sys.name} station — docked`;
  hud.upgrades.innerHTML = UPGRADES.map((u) => {
    const level = game.upgrades[u.id];
    const maxed = level >= u.costs.length;
    const cost = maxed ? null : u.costs[level];
    const pips = '●'.repeat(level) + '○'.repeat(u.costs.length - level);
    return `<div class="upgrade">
      <div class="u-info">
        <div class="u-name">${u.name} <span class="u-pips">${pips}</span></div>
        <div class="u-desc">${u.desc}</div>
      </div>
      <button type="button" data-upgrade="${u.id}" ${maxed || game.data < cost ? 'disabled' : ''}>${maxed ? 'Best' : `Fit — ${cost} data`}</button>
    </div>`;
  }).join('');
}

function refreshPrompt() {
  let text = '';
  if (game.view === 'system') {
    if (game.stranded) text = 'Tanks dry and nothing to skim — press T for an emergency tow (30% of your data).';
    else if (game.nearPlanet === 'anomaly') text = game.fragments >= game.galaxy.fragmentTotal ? 'Hold E — answer the far signal' : 'The signal is sealed — the chart is incomplete';
    else if (game.nearPlanet && !game.nearPlanet.scanned) text = `Hold E — scan ${game.nearPlanet.name}`;
    else if (game.nearPlanet && !game.nearPlanet.mined && game.nearPlanet.type.yieldKind === 'helium') text = `F — skim helium-3 (+${game.nearPlanet.yieldFuel} fuel)`;
    else if (game.nearPlanet && !game.nearPlanet.mined && game.nearPlanet.type.yieldKind === 'ore') text = `F — mine salvage (+${game.nearPlanet.yieldData} data)`;
    else if (game.nearStation) text = 'B — dock at the station';
  } else if (game.view === 'map' && game.selectedSys !== null && game.selectedSys !== game.sysId) {
    const sel = game.galaxy.systems[game.selectedSys];
    text = game.canReach(sel.id) ? `Enter — jump to ${sel.name} (${game.effectiveCost(game.sysId, sel.id)} fuel)` : `${sel.name} is beyond engine range`;
  }
  hud.prompt.hidden = !text;
  if (text) hud.prompt.textContent = text;
}

function refreshEnd() {
  if (game.view !== 'win' && game.view !== 'lost') { hud.end.hidden = true; endShownFor = ''; return; }
  const key = `${game.view}|${game.sol}`;
  if (endShownFor === key) return;
  endShownFor = key;
  const visited = game.galaxy.systems.filter((s) => s.visited).length;
  el('end-title').textContent = game.view === 'win' ? 'THE REACH, MAPPED' : 'THE DRIFTLINE IS LOST';
  el('end-body').textContent = game.view === 'win'
    ? 'The anomaly unfolds into a chart of every road the First Drift ever flew — and at its heart, a road home they never took. Your survey is the one they waited for.'
    : 'Somewhere in the Reach a beacon fades. The next captain will find your charts drifting, and go further for them.';
  el('end-stats').innerHTML = [
    ['Systems visited', `${visited} / ${game.galaxy.systems.length}`],
    ['Worlds scanned', game.scans],
    ['Discoveries', game.discoveries],
    ['Chart fragments', `${game.fragments} / ${game.galaxy.fragmentTotal}`],
    ['Jumps flown', game.jumps],
    ['Sols out', Math.floor(game.sol)],
    ['Data banked', game.data],
  ].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  hud.end.hidden = false;
}

function refreshHud() {
  hud.fuelFill.style.width = `${(game.fuel / game.fuelMax) * 100}%`;
  hud.fuelNum.textContent = `${Math.ceil(game.fuel)}/${game.fuelMax}`;
  hud.hullFill.style.width = `${Math.max(0, (game.hull / game.hullMax) * 100)}%`;
  hud.hullNum.textContent = `${Math.ceil(game.hull)}/${game.hullMax}`;
  hud.dataNum.textContent = game.data;
  hud.fragNum.textContent = `${game.fragments} / ${game.galaxy.fragmentTotal}`;
  hud.solNum.textContent = Math.floor(game.sol);
  hud.btnDock.hidden = !(game.view === 'system' && game.atStation);
  hud.btnTow.hidden = !game.stranded;
  hud.title.hidden = game.view !== 'title';
  const toastOn = game.toast && game.timeMs < game.toast.until;
  hud.toast.hidden = !toastOn;
  if (toastOn) hud.toast.textContent = game.toast.text;
  refreshLog();
  refreshContext();
  refreshStation();
  refreshPrompt();
  refreshEnd();
}

// ---- the loop ---------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (shotName) {
    // Frozen scene for the maker's screenshots: draw one true frame.
    game.timeMs = 5200;
    if (game.view === 'map') game.drawMap(ctx, w, h, backdrop);
    else game.drawSystem(ctx, w, h, backdrop, 5200);
    refreshHud();
    requestAnimationFrame(frame);
    return;
  }
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.view === 'title' && input.pressed('Enter')) game.startSurvey();
  if ((game.view === 'win' || game.view === 'lost') && input.pressed('KeyR')) el('btn-again').click();
  if (game.view === 'station' && input.pressed('Escape')) game.undock();
  game.update(dt, input, { w, h });
  if (game.view === 'map') game.drawMap(ctx, w, h, backdrop);
  else game.drawSystem(ctx, w, h, backdrop, now);
  refreshHud();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
