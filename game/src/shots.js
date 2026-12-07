// shots.js — deterministic scenes for the maker's screenshots.
// Opening the game with ?shot=<name>&seed=<n> builds that seed's Reach,
// fast-forwards a believable survey into it, parks the ship in a photogenic
// spot and freezes the action, so each capture is a real render of the
// game's own code in a state a player could truly reach.

export function applyShot(game, name) {
  const galaxy = game.galaxy;
  const home = galaxy.systems[game.galaxy.homeId];

  if (name === 'map') {
    // Mid-survey on the star map: five systems visited, one fragment in
    // hand, a route being weighed.
    game.view = 'map';
    game.fragments = 1;
    game.data = 64;
    game.fuel = 57;
    game.hull = 88;
    game.scans = 7;
    game.discoveries = 2;
    game.jumps = 6;
    game.sol = 9;
    // Visit a believable chain outward from home.
    let frontier = home;
    const chain = [home];
    for (let step = 0; step < 5; step++) {
      const next = galaxy.systems
        .filter((s) => !chain.includes(s) && Math.hypot(s.x - frontier.x, s.y - frontier.y) <= galaxy.jumpRange)
        .sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0];
      if (!next) break;
      next.visited = true;
      for (const p of next.planets.slice(0, 2)) p.scanned = true;
      chain.push(next);
      frontier = next;
    }
    game.sysId = frontier.id;
    game.selectedSys = null;
    game.log = [];
    game.addLog('Recovered a lost chart fragment, etched on star-metal. (1 of 3)');
    game.addLog('Discovery: a lake that reflects a constellation nobody has charted.');
    game.addLog(`Jumped to ${frontier.name} (−11 fuel).`);
    game.addLog('Scanned a terran garden world — chart data banked.');
    return true;
  }

  if (name === 'system') {
    // In system view, mid-scan of a terran world, log and profile alive.
    const sys = home;
    game.sysId = sys.id;
    game.view = 'system';
    game.data = 38;
    game.fuel = 82;
    game.scans = 3;
    game.sol = 4;
    const target = sys.planets.find((p) => p.type.id === 'terran') || sys.planets[0];
    for (const p of sys.planets) {
      if (p !== target && Math.random() < 0.9) p.scanned = true;
    }
    target.angle = 0.9;
    const pos = game.planetPos(target);
    game.ship.x = pos.x - target.size - 52;
    game.ship.y = pos.y + 20;
    game.ship.angle = 0.35;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.cam.x = game.ship.x;
    game.cam.y = game.ship.y;
    game.nearPlanet = target;
    game.scanTarget = target;
    game.scanProgress = 0.62;
    game.log = [];
    game.addLog('Scanned an ocean world — chart data banked.');
    game.addLog('Discovery: a choir of stones that hums one note lower every year.');
    game.addLog('Helium-3 ice charted on the ice world — worth skimming.');
    return true;
  }

  if (name === 'station') {
    // Docked at home station with data to spend and upgrades to weigh.
    game.sysId = home.id;
    game.view = 'station';
    game.data = 86;
    game.fuel = 41;
    game.hull = 63;
    game.fragments = 1;
    game.scans = 6;
    game.discoveries = 2;
    game.sol = 11;
    game.upgrades.scanner = 1;
    const dock = game.stationPos();
    game.ship.x = dock.x + 120;
    game.ship.y = dock.y + 30;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.cam.x = game.ship.x;
    game.cam.y = game.ship.y;
    game.log = [];
    game.addLog(`Docked at ${home.name} station. The crew chief owes the DRIFTLINE a favour.`);
    return true;
  }

  if (name === 'anomaly') {
    // The end of the survey: chart complete, the far signal in reach.
    const anomalySys = galaxy.systems[galaxy.anomalyId];
    game.sysId = anomalySys.id;
    anomalySys.visited = true;
    game.view = 'system';
    game.fragments = galaxy.fragmentTotal;
    game.data = 132;
    game.fuel = 48;
    game.hull = 77;
    game.scans = 19;
    game.discoveries = 6;
    game.jumps = 17;
    game.sol = 26;
    const ap = game.anomalyPos();
    game.ship.x = ap.x - 120;
    game.ship.y = ap.y + 46;
    game.ship.angle = 0.5;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.cam.x = game.ship.x;
    game.cam.y = game.ship.y;
    game.nearPlanet = 'anomaly';
    game.scanTarget = 'anomaly';
    game.scanProgress = 0.45;
    game.log = [];
    game.addLog('Fragment 3 of 3 recovered. The chart is whole.');
    game.addLog('The far signal has a shape now — and it is turning toward us.');
    game.addLog('One scan left in the Reach. Make it count.');
    return true;
  }

  return false;
}
