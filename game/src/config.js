// Arusara: Keeper of the Tidal Lanterns — shared constants and palette.
// One place for world size, speeds, colours and tuning so every other
// module reads the same numbers.

export const WORLD = { w: 3200, h: 2400 };
export const VIEW = { w: 1280, h: 720 };

export const SPEED = {
  walk: 238,
  sprint: 352,
  cartRoad: 545,
  cartGrass: 305,
  cartMarsh: 165,
  boat: 448,
  wade: 128,
};

export const PALETTE = {
  grassA: '#69a854',
  grassB: '#7cb75e',
  grassC: '#558f47',
  meadow: '#93c46a',
  riceA: '#a8cf6e',
  riceB: '#8fbf5f',
  marshGround: '#5d8a5e',
  marshMud: '#6d7a52',
  sand: '#e3cf9e',
  road: '#c9a86f',
  roadEdge: '#a98852',
  river: '#2e8fa3',
  riverDeep: '#1f6f8b',
  riverFoam: '#bfeaf2',
  lake: '#35a3b5',
  pine: '#2c6e49',
  pineDark: '#1f5538',
  leaf: '#3f8f57',
  leafLight: '#63b06b',
  trunk: '#7a5233',
  thatch: '#c79a4b',
  thatchDark: '#a67c35',
  wall: '#f2e3c2',
  wallPink: '#f0c9a8',
  timber: '#8a5a36',
  stone: '#9aa3a8',
  stoneDark: '#6f7a80',
  lantern: '#ffb84d',
  lanternCore: '#fff3c4',
  indigo: '#23264f',
  ink: '#26302b',
  paper: '#fff7e0',
  accent: '#e4572e',
  teal: '#177e89',
};

export const ZOOM = { foot: 0.92, cart: 0.72, boat: 0.74 };

export const TITLE = 'ARUSARA';
export const SUBTITLE = 'Keeper of the Tidal Lanterns';
export const TAGLINE = 'Light them before the tide forgets.';
