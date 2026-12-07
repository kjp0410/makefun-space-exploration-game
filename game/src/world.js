// world.js — builds the Ashfall Reach for one seed: a connected cluster of
// star systems, their planets, the stations, the hazards, and the quest
// the survey is flown for (three lost chart fragments, and the anomaly
// they point to). Generation is grown outward from the home system so the
// cluster is always reachable inside one engine range at a time.

import { makeRng } from './random.js';
import {
  SYSTEM_HEADS, SYSTEM_TAILS, PLANET_SUFFIXES, STAR_CLASSES,
  PLANET_TYPES, DISCOVERY_TEXTS,
} from './names.js';

export const MAP_W = 2600;
export const MAP_H = 1800;
export const SYSTEM_COUNT = 26;
export const BASE_JUMP_RANGE = 560; // map units one jump may span

function growPositions(rng) {
  // Start at home and keep bolting new systems onto reachable ones: the
  // cluster is connected by construction, never by luck.
  const pts = [{ x: 340, y: MAP_H - 340 }];
  let guard = 0;
  while (pts.length < SYSTEM_COUNT && guard++ < 4000) {
    const anchor = pts[rng.int(0, pts.length - 1)];
    const ang = rng.range(0, Math.PI * 2);
    const dist = BASE_JUMP_RANGE * rng.range(0.42, 0.86);
    const x = anchor.x + Math.cos(ang) * dist;
    const y = anchor.y + Math.sin(ang) * dist;
    if (x < 130 || y < 130 || x > MAP_W - 130 || y > MAP_H - 130) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < 190)) continue;
    pts.push({ x, y });
  }
  return pts;
}

function makePlanets(rng, sysIndex, isAnomalySystem) {
  const count = isAnomalySystem ? rng.int(1, 2) : rng.int(2, 5);
  const planets = [];
  const usedNames = new Set();
  for (let i = 0; i < count; i++) {
    const type = PLANET_TYPES[rng.int(0, PLANET_TYPES.length - 1)];
    let suffix = rng.pick(PLANET_SUFFIXES);
    let tries = 0;
    while (usedNames.has(suffix) && tries++ < 8) suffix = rng.pick(PLANET_SUFFIXES);
    usedNames.add(suffix);
    planets.push({
      id: `${sysIndex}-${i}`,
      name: suffix,
      type,
      orbit: 110 + i * 62 + rng.range(-14, 14),
      angle: rng.range(0, Math.PI * 2),
      speed: rng.range(0.008, 0.03) * (rng.chance(0.25) ? -1 : 1),
      size: type.id === 'gas' ? rng.range(24, 32) : rng.range(11, 21),
      scanned: false,
      mined: false,
      hasDiscovery: type.yieldKind === 'anomaly' && rng.chance(0.55),
      discoveryText: null,
      fragment: false,
      yieldFuel: type.yieldKind === 'helium' ? rng.int(14, 26) : 0,
      yieldData: type.yieldKind === 'ore' ? rng.int(10, 20)
        : type.yieldKind === 'survey' ? rng.int(6, 12) : rng.int(2, 6),
    });
  }
  return planets;
}

export function buildGalaxy(seed) {
  const rng = makeRng(seed);
  const pts = growPositions(rng);
  const usedSysNames = new Set();
  const systems = pts.map((p, i) => {
    let name = rng.pick(SYSTEM_HEADS) + rng.pick(SYSTEM_TAILS);
    let tries = 0;
    while (usedSysNames.has(name) && tries++ < 10) name = rng.pick(SYSTEM_HEADS) + rng.pick(SYSTEM_TAILS);
    usedSysNames.add(name);
    return {
      id: i,
      name,
      x: p.x,
      y: p.y,
      star: STAR_CLASSES[rng.int(0, STAR_CLASSES.length - 1)],
      planets: [],
      hasStation: false,
      hazard: null,
      visited: i === 0,
      isHome: i === 0,
      isAnomaly: false,
    };
  });

  // Stations: home plus three more spread across the Reach by distance.
  const byDistance = systems.slice(1).sort((a, b) =>
    Math.hypot(a.x - pts[0].x, a.y - pts[0].y) - Math.hypot(b.x - pts[0].x, b.y - pts[0].y));
  systems[0].hasStation = true;
  for (const idx of [6, 13, 20]) {
    if (byDistance[idx]) byDistance[idx].hasStation = true;
  }

  // The anomaly waits in the farthest system; fragments hide in three
  // far systems, each on a world worth scanning anyway.
  const farthest = byDistance[byDistance.length - 1];
  farthest.isAnomaly = true;
  const fragmentSystems = [byDistance[10], byDistance[16], byDistance[22]].filter(Boolean);
  const discoveries = rng.shuffled(DISCOVERY_TEXTS.slice());

  for (const sys of systems) {
    sys.planets = makePlanets(rng, sys.id, sys.isAnomaly);
    if (rng.chance(0.3) && !sys.isHome) sys.hazard = rng.chance(0.5) ? 'asteroids' : 'radiation';
    for (const planet of sys.planets) {
      if (planet.hasDiscovery && discoveries.length > 0) {
        planet.discoveryText = discoveries.pop();
      } else if (planet.hasDiscovery) {
        planet.hasDiscovery = false;
      }
    }
  }
  for (const sys of fragmentSystems) {
    const host = sys.planets[0];
    if (host) {
      host.fragment = true;
      host.hasDiscovery = true;
      host.discoveryText = 'a lost chart fragment of the First Drift, etched on a plate of star-metal';
    }
  }

  return {
    seed,
    systems,
    homeId: 0,
    anomalyId: farthest.id,
    jumpRange: BASE_JUMP_RANGE,
    fragmentTotal: fragmentSystems.length,
  };
}

export function jumpCost(galaxy, from, to) {
  const a = galaxy.systems[from];
  const b = galaxy.systems[to];
  return Math.max(4, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 26));
}

export function inRange(galaxy, from, to) {
  const a = galaxy.systems[from];
  const b = galaxy.systems[to];
  return Math.hypot(a.x - b.x, a.y - b.y) <= galaxy.jumpRange;
}

export function systemBlurb(sys) {
  const bits = [`${sys.planets.length} planets`, sys.star.kind];
  if (sys.hasStation) bits.push('station');
  if (sys.hazard === 'asteroids') bits.push('asteroid field');
  if (sys.hazard === 'radiation') bits.push('hard radiation');
  if (sys.isAnomaly) bits.push('unknown signal');
  return bits.join(' · ');
}
