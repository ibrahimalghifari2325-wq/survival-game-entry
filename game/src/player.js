// The player: one job — what Darma does with his hands (gather, eat, raise the torch).
import { FOOD, ITEMS, PLAYER } from './config.js';
import { say } from './world.js';

/** The nearest node within gather reach, or null. */
export function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestDist = PLAYER.gatherRange;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/** Hold E beside a node: after the gather time, take one unit of it. */
export function gatherTick(state, dt, holding) {
  const p = state.player;
  const node = nearestNode(state);
  if (!holding || !node) {
    p.gatherT = 0;
    p.gatherNode = null;
    return;
  }
  p.gatherNode = node;
  p.gatherT += dt;
  if (p.gatherT >= PLAYER.gatherTime) {
    p.gatherT = 0;
    node.amount -= 1;
    node.timer = 0;
    state.inv[node.kind] = (state.inv[node.kind] ?? 0) + 1;
    state.gathered += 1;
    if (node.kind === 'ikan') state.fishCaught += 1;
    if (node.amount <= 0) {
      say(state, `${ITEMS[node.kind].name} habis di sini — akan tumbuh lagi.`, 2);
    }
  }
}

/** Eat the best food in the bag (F): fish first, then coconut. */
export function eatFood(state) {
  if (state.inv.ikan > 0) {
    state.inv.ikan -= 1;
    state.hunger = Math.min(100, state.hunger + FOOD.ikan);
    say(state, `Makan ikan bakar... +${FOOD.ikan} lapar terisi.`, 2);
    return 'ikan';
  }
  if (state.inv.kelapa > 0) {
    state.inv.kelapa -= 1;
    state.hunger = Math.min(100, state.hunger + FOOD.kelapa);
    say(state, `Minum air kelapa... +${FOOD.kelapa} lapar terisi.`, 2);
    return 'kelapa';
  }
  say(state, 'Tidak ada makanan! Kumpulkan kelapa atau pancing ikan.', 2.5);
  return null;
}

/** Raise the torch (Space): a flash of light that sends a boar running. */
export function raiseTorch(state) {
  const p = state.player;
  if (state.inv.obor <= 0 && !state.built.campfire) {
    say(state, 'Tidak ada obor! Buat obor dari kayu + kelapa (Q).', 2.5);
    return false;
  }
  p.torchUp = true;
  state.flashT = 0.9;
  return true;
}
