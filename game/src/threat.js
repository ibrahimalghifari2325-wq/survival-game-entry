// Threats: one job — the wild boar that raids the camp and the storm waves that
// break over the low beach. Both are visible, telegraphed, and answerable.
import { BOAR, CAMPFIRE, STORM, VIEW } from './config.js';
import { onHighGround, say } from './world.js';

/** A boar pads in from the dark edge of the islet, heading for the campfire. */
export function spawnBoar(state) {
  const fromLeft = state.random() < 0.5;
  const boar = {
    x: fromLeft ? -50 : VIEW.width + 50,
    y: 340 + state.random() * 70,
    mode: 'stalk',
    modeT: 0,
    cooldown: 0,
    stolen: 0,
    dir: fromLeft ? 1 : -1,
    bob: state.random() * 6.28,
  };
  state.boars.push(boar);
  say(state, 'Babi hutan datang dari kegelapan! Usir dengan obor (Spasi).', 3.5);
  return boar;
}

/** Advance every boar one step: stalk, telegraph, charge, steal, flee. */
export function updateBoars(state, dt) {
  let events = 0;
  const p = state.player;
  for (const boar of state.boars) {
    boar.bob += dt * 6;
    boar.modeT += dt;
    if (boar.cooldown > 0) boar.cooldown -= dt;
    const distToPlayer = Math.hypot(boar.x - p.x, boar.y - p.y);
    const distToFire = Math.hypot(boar.x - CAMPFIRE.x, boar.y - CAMPFIRE.y);

    // A torch flash close by sends it running for the dark.
    if (state.flashT > 0 && distToPlayer < BOAR.flashFleeRange) {
      boar.mode = 'flee';
      boar.modeT = 0;
    }

    if (boar.mode === 'flee') {
      const away = boar.x < p.x ? -1 : 1;
      boar.x += away * BOAR.fleeSpeed * dt;
      boar.dir = away;
      if (Math.abs(boar.x) > VIEW.width + 80 || boar.modeT > 3) boar.gone = true;
      continue;
    }

    if (boar.mode === 'stalk') {
      // Creep toward the campfire, where the food is.
      const dx = CAMPFIRE.x - boar.x;
      const dy = CAMPFIRE.y - boar.y;
      const len = Math.hypot(dx, dy) || 1;
      boar.x += (dx / len) * BOAR.speed * dt;
      boar.y += (dy / len) * BOAR.speed * dt * 0.6;
      boar.dir = dx > 0 ? 1 : -1;
      // Close to the player? Paw the ground, then charge.
      if (distToPlayer < 150) {
        boar.mode = 'telegraph';
        boar.modeT = 0;
      } else if (distToFire < BOAR.stealRange) {
        stealFood(state, boar);
      }
    } else if (boar.mode === 'telegraph') {
      // 0.7 s of snorting and pawing: the charge is coming, get clear or flash.
      if (boar.modeT > 0.7) {
        boar.mode = 'charge';
        boar.modeT = 0;
      }
    } else if (boar.mode === 'charge') {
      const dx = p.x - boar.x;
      const dy = p.y - boar.y;
      const len = Math.hypot(dx, dy) || 1;
      boar.x += (dx / len) * BOAR.chargeSpeed * dt;
      boar.y += (dy / len) * BOAR.chargeSpeed * dt;
      boar.dir = dx > 0 ? 1 : -1;
      if (distToPlayer < 34 && boar.cooldown <= 0) {
        boar.cooldown = BOAR.attackCooldown;
        state.health = Math.max(0, state.health - BOAR.attackDamage);
        state.shake = 0.8;
        say(state, `Babi hutan menyeruduk! -${BOAR.attackDamage} kesehatan.`, 2.5);
        events |= 1; // EVENT_HIT
        boar.mode = 'stalk';
        boar.modeT = 0;
      } else if (boar.modeT > 1.1) {
        boar.mode = 'stalk';
        boar.modeT = 0;
      }
    }
  }
  state.boars = state.boars.filter((b) => !b.gone);
  return events;
}

/** At the fire, the boar snatches the best food it can find and backs away. */
function stealFood(state, boar) {
  const food = state.inv.ikan > 0 ? 'ikan' : state.inv.kelapa > 0 ? 'kelapa' : null;
  if (food) {
    state.inv[food] -= 1;
    boar.stolen += 1;
    say(state, `Babi hutan mencuri ${food === 'ikan' ? 'ikan' : 'kelapa'}! Usir dia!`, 3);
  } else {
    say(state, 'Babi hutan mengendus-endus — tidak ada makanan untuk dicuri.', 2.5);
  }
  boar.mode = 'flee';
  boar.modeT = 0;
}

export { STORM, onHighGround };
