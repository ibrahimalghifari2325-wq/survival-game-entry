// Mercusuar Terakhir — tuning and world definitions.
// One job: every number the game balances on, in one place.
export const VIEW = { width: 1280, height: 480 };
export const STEP = 1 / 60;

// A full day is 70 seconds: 42 s of daylight, 28 s of night.
export const DAY_SECONDS = 42;
export const NIGHT_SECONDS = 28;
export const DAYS_TO_WIN = 5;

// Survival drains (per second). Night is hungrier than day.
export const HUNGER_DAY = 0.55;
export const HUNGER_NIGHT = 1.15;
export const HUNGER_STARVE_DAMAGE = 2.5;
export const HEALTH_MAX = 100;
export const HUNGER_MAX = 100;

// The player: Darma, penjaga mercusuar, in a yellow raincoat.
export const PLAYER = {
  speed: 175,
  radius: 16,
  gatherRange: 62,
  gatherTime: 0.55,
};

// The islet Pulau Karang: sand ellipse, grass heart, high rock for the lighthouse.
export const ISLET = { cx: 640, cy: 338, rx: 545, ry: 132 };
export const GRASS = { cx: 640, cy: 322, rx: 440, ry: 98 };
export const HIGH_ROCK = { cx: 1062, cy: 262, rx: 158, ry: 72 };
export const LIGHTHOUSE = { x: 1062, y: 208, topY: 92 };
export const CAMPFIRE = { x: 520, y: 352 };
export const SHELTER = { x: 838, y: 306 };
export const SHALLOWS = { x: 985, y: 428, rx: 150, ry: 26 };
export const BEACH_LINE = 398;

// Items: six inventory slots, in HUD order.
export const ITEMS = {
  kayu:   { name: 'Kayu Apung', color: '#b08954', icon: 'kayu' },
  kelapa: { name: 'Kelapa',     color: '#7fb069', icon: 'kelapa' },
  ikan:   { name: 'Ikan',       color: '#5aa9e6', icon: 'ikan' },
  batu:   { name: 'Batu',       color: '#8d99ae', icon: 'batu' },
  tali:   { name: 'Tali',       color: '#e9c46a', icon: 'tali' },
  obor:   { name: 'Obor',       color: '#f4845f', icon: 'obor' },
};
export const INVENTORY_ORDER = ['kayu', 'kelapa', 'ikan', 'batu', 'tali', 'obor'];

// Food values (hunger restored when eaten with F).
export const FOOD = { kelapa: 14, ikan: 26 };

// Gather nodes: kind, where they sit, what they give, how long they take to regrow.
export const NODES = [
  { kind: 'kayu',   x: 252,  y: 402, yield: 2, regrow: 14 },
  { kind: 'kayu',   x: 418,  y: 424, yield: 2, regrow: 14 },
  { kind: 'kayu',   x: 706,  y: 432, yield: 2, regrow: 14 },
  { kind: 'kayu',   x: 1124, y: 408, yield: 2, regrow: 14 },
  { kind: 'kelapa', x: 182,  y: 296, yield: 2, regrow: 18 },
  { kind: 'kelapa', x: 302,  y: 268, yield: 2, regrow: 18 },
  { kind: 'kelapa', x: 424,  y: 298, yield: 2, regrow: 18 },
  { kind: 'ikan',   x: 940,  y: 428, yield: 1, regrow: 6 },
  { kind: 'ikan',   x: 1030, y: 434, yield: 1, regrow: 6 },
  { kind: 'ikan',   x: 1118, y: 426, yield: 1, regrow: 6 },
  { kind: 'batu',   x: 958,  y: 282, yield: 2, regrow: 20 },
  { kind: 'batu',   x: 1152, y: 322, yield: 2, regrow: 20 },
  { kind: 'batu',   x: 352,  y: 382, yield: 2, regrow: 20 },
  { kind: 'batu',   x: 624,  y: 402, yield: 2, regrow: 20 },
  { kind: 'tali',   x: 384,  y: 322, yield: 1, regrow: 16 },
  { kind: 'tali',   x: 906,  y: 382, yield: 1, regrow: 16 },
];

// The wild boar (babi hutan): how it hunts, how hard it hits, how light drives it off.
export const BOAR = {
  speed: 62,
  chargeSpeed: 205,
  stealRange: 46,
  attackDamage: 12,
  attackCooldown: 1.4,
  flashFleeRange: 190,
  fleeSpeed: 150,
};

// Storm waves (ombak badai): warning, then the crash over the low beach.
export const STORM = {
  warnSeconds: 2.2,
  crashSeconds: 1.6,
  damage: 15,
  beachTop: 398,
};

// The lighthouse lamp: burns one kayu a night; a dark lamp makes nights harder.
export const LAMP = { fuelPerNight: 1, repairCost: { batu: 2, tali: 1 } };
