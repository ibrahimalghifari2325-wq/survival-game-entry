// The world of Pulau Karang: one job — hold the whole game state and advance it
// one fixed step at a time (day/night, hunger, lamp fuel, nodes, storms, boars).
import {
  BOAR, CAMPFIRE, DAYS_TO_WIN, DAY_SECONDS, HEALTH_MAX, HUNGER_DAY, HUNGER_MAX,
  HUNGER_NIGHT, HUNGER_STARVE_DAMAGE, ISLET, LAMP, NIGHT_SECONDS, NODES, PLAYER,
  SHELTER, SHALLOWS, STORM,
} from './config.js';
import { spawnBoar, updateBoars } from './threat.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_DAY = 8;
export const EVENT_MESSAGE = 16;

/** A fresh game state: Darma by the campfire pit on the morning of day 1. */
export function freshState(random) {
  return {
    random,
    day: 1,
    // 0..1 through the day: below 0.6 is daylight, at/above is night.
    time: 0.08,
    player: { x: 520, y: 392, dir: 1, moving: false, torchUp: false, gatherT: 0, gatherNode: null },
    health: HEALTH_MAX,
    hunger: HUNGER_MAX,
    inv: { kayu: 1, kelapa: 1, ikan: 0, batu: 1, tali: 0, obor: 1 },
    nodes: NODES.map((n) => ({ ...n, amount: n.yield, timer: 0 })),
    built: { campfire: false, shelter: false, shelterProgress: 0 },
    lamp: { lit: true, condition: 100, fuel: 3 },
    boars: [],
    storm: { active: false, phase: 'idle', timer: 0, warned: false },
    menuOpen: false,
    menuIndex: 0,
    message: '',
    messageTimer: 0,
    shake: 0,
    flashT: 0,
    boarsTonight: 0,
    boarsSpawnedTonight: 0,
    wavesTonight: 0,
    fishCaught: 0,
    gathered: 0,
    builtCount: 0,
    timeSurvived: 0,
    won: false,
    over: false,
  };
}

/** True while the sun is up. */
export function isDay(state) {
  return state.time < DAY_SECONDS / (DAY_SECONDS + NIGHT_SECONDS);
}

/** 0..1 through the current daylight or night stretch, for the sun/moon arc. */
export function phaseProgress(state) {
  const dayFrac = DAY_SECONDS / (DAY_SECONDS + NIGHT_SECONDS);
  return state.time < dayFrac ? state.time / dayFrac : (state.time - dayFrac) / (1 - dayFrac);
}

/** How dark the night overlay is: 0 in full day, up to 0.46 on a lamp-lit night. */
export function darkness(state) {
  if (isDay(state)) return 0;
  const base = 0.46;
  return state.lamp.lit ? base : Math.min(0.75, base + 0.29);
}

/** Show a toast line for a few seconds. */
export function say(state, text, seconds = 3) {
  state.message = text;
  state.messageTimer = seconds;
}

/** Create the world: state plus reset/step, driven by the seeded random. */
export function createWorld(random) {
  const state = freshState(random);

  function reset() {
    const next = freshState(random);
    for (const key of Object.keys(next)) state[key] = next[key];
  }

  /** Advance the world one fixed step. `dir` is the player's movement. Returns events. */
  function step(dt, dir, attract) {
    let events = 0;
    if (state.over || state.won) return events;
    state.timeSurvived += dt;

    // The clock: day rolls into night, night rolls into the next day.
    const dayLength = DAY_SECONDS + NIGHT_SECONDS;
    const wasDay = isDay(state);
    state.time += dt / dayLength;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.boarsSpawnedTonight = 0;
      state.wavesTonight = 0;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        return events | EVENT_WIN;
      }
      events |= EVENT_DAY;
      say(state, `Hari ${state.day} — matahari terbit. Kumpulkan bekal sebelum malam.`, 3.5);
    }
    const nowDay = isDay(state);
    if (wasDay && !nowDay) {
      // Nightfall: burn lamp fuel, or the lamp goes dark.
      if (state.lamp.lit) {
        if (state.inv.kayu >= LAMP.fuelPerNight) {
          state.inv.kayu -= LAMP.fuelPerNight;
          state.lamp.fuel -= 1;
        } else {
          state.lamp.lit = false;
          say(state, 'Lampu mercusuar PADAM — kehabisan kayu! Malam jadi lebih berbahaya.', 4);
        }
      }
      const boars = state.day >= 2 ? 2 : 1;
      state.boarsTonight = state.lamp.lit ? boars : boars + 1;
      say(state, state.lamp.lit
        ? 'Malam tiba. Lampu menyala — jaga apimu, babi hutan mengintai.'
        : 'Malam tiba dan lampu PADAM. Babi hutan berani mendekat!', 4);
    }

    // Hunger drains; an empty belly eats health.
    const drain = nowDay ? HUNGER_DAY : HUNGER_NIGHT;
    state.hunger = Math.max(0, state.hunger - drain * dt);
    if (state.hunger <= 0) {
      state.health = Math.max(0, state.health - HUNGER_STARVE_DAMAGE * dt);
      if (state.health <= 0) {
        state.over = true;
        return events | EVENT_OVER;
      }
    }

    // Gather nodes regrow on their own timers.
    for (const node of state.nodes) {
      if (node.amount < node.yield) {
        node.timer += dt;
        if (node.timer >= node.regrow) {
          node.amount = node.yield;
          node.timer = 0;
        }
      }
    }

    // The player walks (clamped to the islet's sand) unless the game is in attract mode.
    if (!attract) movePlayer(state, dir, dt);
    else idleWander(state, dt);

    // Torch flash fades; screen shake settles.
    if (state.flashT > 0) state.flashT = Math.max(0, state.flashT - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);

    // Night threats: boars stalk the camp, storms break over the low beach.
    if (!nowDay) {
      if (state.boarsSpawnedTonight < state.boarsTonight && state.boars.length < 3) {
        const boar = spawnBoar(state);
        if (boar) state.boarsSpawnedTonight += 1;
      }
      if (state.day >= 2 && !state.storm.active && state.wavesTonight < 2) {
        if (state.random() < dt * 0.045) {
          state.storm = { active: true, phase: 'warn', timer: STORM.warnSeconds, warned: true };
          state.wavesTonight += 1;
          say(state, 'OMBAK BADAI datang! Naik ke batu tinggi!', 2.5);
        }
      }
    }
    if (state.storm.active) updateStorm(state, dt);
    const boarEvents = updateBoars(state, dt);
    events |= boarEvents;
    if (state.health <= 0) {
      state.over = true;
      return events | EVENT_OVER;
    }

    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }
    return events;
  }

  function updateStorm(state, dt) {
    const storm = state.storm;
    storm.timer -= dt;
    if (storm.phase === 'warn' && storm.timer <= 0) {
      storm.phase = 'crash';
      storm.timer = STORM.crashSeconds;
      state.shake = 1;
      // Anyone caught on the low beach when the wave breaks is hurt.
      if (state.player.y > STORM.beachTop && !onHighGround(state)) {
        state.health = Math.max(0, state.health - STORM.damage);
        state.player.y = Math.max(ISLET.cy - 60, state.player.y - 90);
        say(state, `Ombak menghantam! -${STORM.damage} kesehatan.`, 3);
      }
    } else if (storm.phase === 'crash' && storm.timer <= 0) {
      storm.active = false;
      storm.phase = 'idle';
    }
  }

  return { state, reset, step };
}

/** The high rock around the lighthouse is the only ground a storm wave cannot reach. */
export function onHighGround(state) {
  const dx = (state.player.x - 1062) / 158;
  const dy = (state.player.y - 262) / 72;
  return dx * dx + dy * dy <= 1;
}

function movePlayer(state, dir, dt) {
  const p = state.player;
  const len = Math.hypot(dir.x, dir.y);
  p.moving = len > 0;
  if (len > 0) {
    const nx = p.x + (dir.x / len) * PLAYER.speed * dt;
    const ny = p.y + (dir.y / len) * PLAYER.speed * dt;
    p.dir = dir.x !== 0 ? Math.sign(dir.x) : p.dir;
    if (insideIslet(nx, p.y)) p.x = nx;
    if (insideIslet(p.x, ny)) p.y = ny;
  }
  p.torchUp = p.torchUp && state.flashT > 0;
}

/** A slow drift for the title screen's attract mode. */
function idleWander(state, dt) {
  const p = state.player;
  const t = state.timeSurvived;
  const nx = CAMPFIRE.x + Math.sin(t * 0.25) * 60;
  const ny = CAMPFIRE.y + 42 + Math.cos(t * 0.18) * 14;
  p.dir = nx > p.x ? 1 : -1;
  p.x = nx;
  p.y = ny;
  p.moving = true;
}

/** Inside the sand ellipse (or the shallows' fishing edge). */
export function insideIslet(x, y) {
  const dx = (x - ISLET.cx) / ISLET.rx;
  const dy = (y - ISLET.cy) / ISLET.ry;
  if (dx * dx + dy * dy <= 1) return true;
  const sx = (x - SHALLOWS.x) / SHALLOWS.rx;
  const sy = (y - SHALLOWS.y) / SHALLOWS.ry;
  return sx * sx + sy * sy <= 1;
}

export { CAMPFIRE, SHELTER };
