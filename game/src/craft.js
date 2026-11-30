// Crafting and building: one job — the build menu's recipes and what they cost.
import { LAMP } from './config.js';
import { say } from './world.js';

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Api Unggun',
    desc: 'Hangat + cahaya. Masak dan usir babi.',
    cost: { kayu: 3, batu: 2 },
    once: true,
  },
  {
    id: 'shelter',
    name: 'Pondok',
    desc: 'Tidur aman: lapar berkurang di malam hari.',
    cost: { kayu: 5, batu: 3 },
    once: true,
  },
  {
    id: 'lamp',
    name: 'Perbaiki Lampu',
    desc: 'Lampu mercusuar menyala terang lagi.',
    cost: { batu: 2, tali: 1 },
    once: false,
  },
  {
    id: 'torch',
    name: 'Buat Obor',
    desc: 'Obor untuk mengusir babi hutan (Spasi).',
    cost: { kayu: 1, kelapa: 1 },
    once: false,
  },
];

/** The cost line the menu shows, e.g. "3 kayu · 2 batu". */
export function costText(recipe) {
  const names = { kayu: 'kayu', kelapa: 'kelapa', ikan: 'ikan', batu: 'batu', tali: 'tali', obor: 'obor' };
  return Object.entries(recipe.cost)
    .map(([item, n]) => `${n} ${names[item]}`)
    .join(' · ');
}

/** Can this recipe be built right now (owned it already, or short on materials)? */
export function canBuild(state, recipe) {
  if (recipe.once && state.built[recipe.id]) return { ok: false, why: 'Sudah dibangun.' };
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((state.inv[item] ?? 0) < n) return { ok: false, why: `Butuh ${costText(recipe)}.` };
  }
  return { ok: true, why: '' };
}

/** Spend the materials and apply the recipe. Returns true when it built. */
export function build(state, recipe) {
  const check = canBuild(state, recipe);
  if (!check.ok) {
    say(state, check.why, 2.5);
    return false;
  }
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;
  if (recipe.id === 'campfire') state.built.campfire = true;
  if (recipe.id === 'shelter') {
    state.built.shelter = true;
    state.built.shelterProgress = 1;
  }
  if (recipe.id === 'lamp') {
    state.lamp.condition = 100;
    state.lamp.lit = true;
    say(state, 'Lampu diperbaiki — sinarnya menyapu laut lagi!', 3);
  }
  if (recipe.id === 'torch') {
    state.inv.obor = (state.inv.obor ?? 0) + 1;
    say(state, 'Obor dibuat. Tekan Spasi untuk mengibaskan cahaya.', 2.5);
  }
  if (recipe.id === 'campfire') say(state, 'Api unggun menyala! Hangat dan terang.', 3);
  if (recipe.id === 'shelter') say(state, 'Pondok selesai! Malam di dalam pondok lebih aman.', 3);
  state.builtCount += 1;
  return true;
}

/** Inside the pondok at night, hunger drains half as fast. */
export function shelterBonus(state) {
  if (!state.built.shelter) return 1;
  const p = state.player;
  const dx = (p.x - 838) / 70;
  const dy = (p.y - 306) / 46;
  return dx * dx + dy * dy <= 1 ? 0.5 : 1;
}

/** The lamp's condition wears a little every night it burns. */
export function wearLamp(state) {
  state.lamp.condition = Math.max(0, state.lamp.condition - 12);
  if (state.lamp.condition <= 0) {
    state.lamp.lit = false;
    say(state, 'Lampu rusak! Perbaiki dengan 2 batu + 1 tali (Q).', 4);
  }
}

export { LAMP };
