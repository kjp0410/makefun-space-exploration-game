// names.js — the naming pools for DRIFTLINE's Ashfall Reach.
// Every system, planet and discovery is assembled from these fragments so
// no two surveys read alike, and none of them borrow a name from a
// published game: the Reach and everything in it are invented here.

export const SYSTEM_HEADS = [
  'Ash', 'Beryl', 'Cinder', 'Dusk', 'Ember', 'Fenn', 'Gale', 'Harrow',
  'Ivo', 'Juniper', 'Kestrel', 'Lark', 'Maren', 'Noll', 'Ostra', 'Pell',
  'Quill', 'Rook', 'Sable', 'Tarn', 'Umber', 'Vesper', 'Wren', 'Yarrow',
  'Zephyr', 'Alder', 'Bracken', 'Corvid', 'Delf', 'Sorrel',
];

export const SYSTEM_TAILS = [
  'fall', 'mere', 'wick', 'holm', 'reach', 'strand', 'fell', 'gate',
  'haven', 'spire', 'watch', 'deep', 'marsh', 'crest', 'hollow', 'point',
];

export const PLANET_SUFFIXES = [
  'Prime', 'Minor', 'Major', 'Secundus', 'Tertius', 'Veil', 'Crown',
  'Anchor', 'Sorrow', 'Gift', 'Lantern', 'Throne',
];

export const STAR_CLASSES = [
  { kind: 'amber dwarf', color: '#ffb454', glow: '#ff8a3c', radius: 26 },
  { kind: 'pale giant', color: '#ffe9c4', glow: '#ffc98a', radius: 34 },
  { kind: 'red ember', color: '#ff7a5c', glow: '#e84e36', radius: 22 },
  { kind: 'blue lance', color: '#a8c8ff', glow: '#5c8aff', radius: 24 },
  { kind: 'white ember', color: '#f4f6ff', glow: '#b9c6ff', radius: 20 },
];

// Planet types: palette, what a scan reports, and what a visit can yield.
// yieldKind: 'helium' (fuel), 'ore' (data-rich salvage), 'survey' (data),
// 'anomaly' (a discovery waits here), 'none'.
export const PLANET_TYPES = [
  { id: 'terran', label: 'Terran garden', base: '#3f9e63', shade: '#1d5c3a', accent: '#7fd08f', yieldKind: 'survey' },
  { id: 'ocean', label: 'Ocean world', base: '#2f6fd0', shade: '#173f7d', accent: '#7fb8ff', yieldKind: 'survey' },
  { id: 'desert', label: 'Desert world', base: '#c99a4a', shade: '#7d5a24', accent: '#e8c887', yieldKind: 'ore' },
  { id: 'ice', label: 'Ice world', base: '#bcd8e8', shade: '#6d94ad', accent: '#ffffff', yieldKind: 'helium' },
  { id: 'lava', label: 'Lava world', base: '#8a3b26', shade: '#4a1c10', accent: '#ff9a3c', yieldKind: 'ore' },
  { id: 'gas', label: 'Gas giant', base: '#9a7fd0', shade: '#57448a', accent: '#d0bfff', yieldKind: 'helium' },
  { id: 'barren', label: 'Barren rock', base: '#8d8578', shade: '#57503f', accent: '#c9c0ab', yieldKind: 'ore' },
  { id: 'crystal', label: 'Crystal world', base: '#57c8c0', shade: '#256b6b', accent: '#b8fff4', yieldKind: 'anomaly' },
  { id: 'jungle', label: 'Jungle world', base: '#2e7d46', shade: '#14401f', accent: '#a4e87f', yieldKind: 'anomaly' },
  { id: 'ashen', label: 'Ashen world', base: '#6e6259', shade: '#3a332c', accent: '#ffb08a', yieldKind: 'survey' },
];

export const DISCOVERY_TEXTS = [
  'a field of glass trees, still growing toward a sun that left long ago',
  'ruins of a harbour that sailed on light; the berths are still numbered',
  'a choir of stones that hums one note lower every year',
  'the wreck of the survey ketch LONG ODDS, her log intact and apologetic',
  'a forest that folds itself away when anything lands',
  'burial sails of the First Drift, each embroidered with a different sky',
  'a lake that reflects a constellation nobody has charted',
  'the listening post of an empire that only ever listened',
  'a garden of statues, all of them looking at the same empty chair',
  'frozen lightning, caged in ice older than the Reach itself',
  'a beacon that repeats one word in a language made of weather',
  'the shell of a world-turtle, hollow, patient, and very slightly warm',
];

export const ANOMALY_NAMES = [
  'the Meridian Anomaly',
  'the Hollow Star',
  'the Ninth Bell',
  'the Cartographer\u2019s Error',
];
