// Every sprite in the game, drawn in code. No image files.
// Each entry in SHAPES draws on a 16x16 grid (see pixels.js for the colour keys). Items and gear are
// built from simple shapes; creatures are drawn as a left half and mirrored.
// To add a sprite: write a shape here, then point an item, monster or pet at it in the maps below.
import { Px } from './pixels.js';
import { ITEM_BY_ID, FOODS, TIER_HIDES } from '../data/items.js';
import { GEAR_BY_ID } from '../data/gear.js';
import { FAMILIES, formStage } from '../data/pets.js';

const steam = p => p.set(6, 2, 'h').set(6, 1, 'h').set(9, 2, 'h').set(10, 1, 'h');

export const SHAPES = {
  // ---------- Items ----------
  leaf: p => p.rows(2, [2, 4, 6, 6, 8, 8, 6, 6, 4, 2], 'a').line(8, 4, 8, 10, 'b').rect(7, 12, 2, 3, 'm'),
  mushroom: p => p.rows(3, [4, 8, 10, 12, 12], 'a').rows(8, [4, 4, 4, 4, 6], 'w').set(5, 5, 'c').set(9, 4, 'c').set(10, 6, 'c'),
  berry: p => p.disc(5, 10, 3, 'a').disc(11, 10, 3, 'a').disc(8, 6, 3, 'a').rows(1, [2, 4], 'l'),
  bulb: p => p.rows(3, [2, 2, 4, 8, 10, 10, 10, 8, 6], 'a').rows(12, [2, 4], 'n'),
  seed: p => p.rows(6, [2, 4, 6, 6, 6, 4, 2], 'a').line(8, 5, 10, 2, 'l').set(11, 2, 'l'),
  ore: p => p.rows(4, [4, 8, 10, 12, 12, 12, 12, 10, 8], 'd').rect(5, 7, 2, 2, 'a').rect(9, 9, 2, 2, 'a').rect(8, 5, 2, 1, 'a').rect(5, 11, 2, 1, 'a').set(5, 7, 'c').set(9, 9, 'c'),
  crystal: p => p.rows(1, [2, 2, 4, 4, 6, 6, 6, 6, 6, 6, 4, 4, 2], 'a').rows(8, [2, 2, 4, 4, 4], 'a', 4).line(8, 3, 8, 11, 'c'),
  gem: p => p.rows(4, [6, 8, 10, 10, 8, 6, 4, 2], 'a').line(5, 6, 10, 6, 'c').set(8, 9, 'c'),
  bone: p => p.line(5, 11, 11, 5, 'a').line(5, 10, 10, 5, 'a').disc(4, 11, 1, 'a').disc(11, 4, 1, 'a').set(5, 12, 'a').set(12, 5, 'a'),
  wing: p => p.rows(4, [4, 8, 12, 12, 12, 10, 8, 4], 'a').set(4, 9, '.').set(8, 10, '.').set(11, 9, '.').line(3, 6, 12, 6, 'b'),
  fang: p => p.rows(2, [6, 6, 6, 4, 4, 4, 2, 2, 2, 2], 'a'),
  hide: p => p.rows(3, [8, 12, 12, 10, 10, 10, 10, 12, 12, 8], 'a').set(8, 6, 'b').set(7, 9, 'b'),
  egg: p => p.rows(2, [4, 6, 8, 8, 10, 10, 10, 10, 10, 8, 6, 4], 'a').set(6, 6, 'c').set(10, 9, 'b').set(7, 10, 'b').set(9, 5, 'b'),
  scales: p => p.disc(5, 6, 2, 'a').disc(10, 6, 2, 'a').disc(8, 10, 2, 'a'),
  pearl: p => p.disc(8, 8, 4, 'a').set(6, 6, 'w').set(7, 6, 'w'),
  fish: p => p.rows(5, [4, 8, 10, 10, 8, 4], 'a', 7).rect(12, 6, 1, 4, 'a').rect(13, 5, 2, 6, 'a').set(4, 7, 'k').line(6, 9, 9, 9, 'b'),
  meat: p => p.disc(7, 9, 4, 'a').line(10, 6, 13, 3, 'w').disc(13, 3, 1, 'w').set(6, 8, 'c'),
  cookedfish: p => steam(SHAPES.fish(p).rect(3, 12, 11, 1, 'g')),
  cookedmeat: p => steam(SHAPES.meat(p)),
  stew: p => steam(p.rows(8, [12, 12, 10, 8, 6], 'd').rows(7, [10], 'a').set(6, 7, 'c').set(9, 7, 'b')),
  potion: p => p.rect(7, 2, 2, 1, 'n').rect(7, 3, 2, 3, 'h').disc(8, 10, 4, 'a').set(6, 8, 'w'),
  flask: p => p.rect(7, 1, 2, 1, 'n').rect(7, 2, 2, 3, 'h').rows(5, [4, 6, 8, 10, 10, 10, 10, 8], 'a').set(5, 8, 'w').set(5, 9, 'w'),
  ink: p => p.rect(6, 3, 4, 2, 'n').rows(5, [6, 10, 10, 10, 10, 10, 8], 'a').set(5, 7, 'c'),
  essence: p => p.disc(8, 8, 5, 'a').set(8, 5, 'c').set(6, 7, 'c').set(7, 8, 'w').set(8, 8, 'w').set(9, 9, 'c').set(10, 7, 'b'),
  tooth: p => p.rows(3, [6, 8, 8, 6, 6, 4, 4, 2], 'a').set(7, 3, '.').set(8, 3, '.'),
  silk: p => p.rect(5, 4, 6, 8, 'a').rect(4, 3, 8, 1, 'n').rect(4, 12, 8, 1, 'n').line(5, 6, 10, 6, 'b').line(5, 9, 10, 9, 'b'),
  dust: p => p.rows(8, [2, 6, 8, 10, 12], 'a').set(5, 5, 'a').set(10, 4, 'a').set(12, 7, 'a').set(3, 7, 'a'),
  fur: p => p.rows(3, [2, 4, 6, 8, 10, 10, 12, 12, 10], 'a').set(4, 12, 'a').set(8, 12, 'a').set(11, 12, 'a'),
  core: p => p.disc(8, 8, 5, 'd').disc(8, 8, 2, 'a').line(4, 6, 6, 7, 'a').line(10, 10, 12, 11, 'a').line(10, 5, 9, 6, 'a'),
  eye: p => p.rows(5, [6, 10, 12, 12, 10, 6], 'w').disc(8, 8, 2, 'a').set(8, 8, 'k').line(2, 8, 3, 8, 'r'),
  claw: p => p.line(5, 13, 6, 7, 'a').line(6, 13, 7, 7, 'a').line(7, 7, 11, 3, 'a').line(6, 7, 10, 3, 'a').set(4, 13, 'a'),
  biscuit: p => p.rect(5, 7, 6, 3, 'a').disc(4, 6, 1, 'a').disc(4, 10, 1, 'a').disc(11, 6, 1, 'a').disc(11, 10, 1, 'a'),
  rune: p => p.rows(3, [6, 8, 10, 10, 10, 10, 10, 10, 8, 6], 'd').line(8, 5, 8, 10, 'a').line(6, 7, 8, 5, 'a').line(10, 7, 8, 5, 'a').line(6, 10, 10, 10, 'a'),
  coin: p => p.disc(8, 8, 5, 'a').rect(7, 6, 2, 5, 'c'),
  // tools
  sickle: p => p.line(4, 13, 8, 9, 'n').line(5, 13, 9, 9, 'n').line(9, 9, 12, 6, 'a').line(12, 6, 12, 3, 'a').line(12, 3, 9, 1, 'a').line(11, 6, 11, 3, 'a').line(11, 3, 8, 2, 'a'),
  pickaxe: p => p.line(4, 13, 10, 7, 'n').line(5, 13, 11, 7, 'n').line(5, 5, 9, 3, 'a').line(9, 3, 13, 6, 'a').line(5, 6, 9, 4, 'a').line(9, 4, 13, 7, 'a'),
  snare: p => p.disc(8, 7, 4, 'a').disc(8, 7, 2, '.').rect(7, 11, 2, 4, 'n'),
  rod: p => p.line(3, 13, 12, 2, 'n').line(4, 13, 13, 2, 'n').line(13, 3, 13, 10, 'h').set(12, 11, 'a').set(13, 11, 'a').set(11, 10, 'a').disc(5, 11, 1, 'a'),
  // ---------- Gear ----------
  staff: p => p.line(4, 14, 10, 5, 'n').line(5, 14, 11, 5, 'n').disc(11, 3, 2, 'a').set(10, 2, 'w'),
  tome: p => p.rect(4, 3, 9, 11, 'a').rect(12, 4, 1, 9, 'w').rect(7, 6, 3, 4, 'y').set(8, 7, 'a'),
  hat: p => p.rows(1, [2, 2, 4, 4, 6, 6, 8, 8, 10], 'a').rows(10, [14, 14], 'a').rect(4, 9, 8, 1, 'y'),
  robe: p => p.rows(2, [4, 6, 10, 12, 12, 8, 8, 10, 10, 12, 12, 12], 'a').rect(5, 8, 6, 1, 'y').line(8, 3, 8, 7, 'b'),
  gloves: p => p.rows(5, [8, 10, 10, 10, 8, 8, 6, 6], 'a').rect(4, 3, 2, 3, 'a').rect(7, 2, 2, 3, 'a').rect(10, 3, 2, 3, 'a').rect(5, 12, 6, 1, 'y'),
  boots: p => p.rect(5, 3, 4, 8, 'a').rect(5, 10, 8, 3, 'a').rect(5, 13, 8, 1, 'm').rect(5, 3, 4, 1, 'y'),
  amulet: p => p.line(4, 2, 7, 8, 'y').line(12, 2, 9, 8, 'y').rows(8, [4, 6, 6, 4, 2], 'a').set(7, 9, 'w'),
  ring: p => p.disc(8, 10, 4, 'y').disc(8, 10, 2, '.').rows(3, [2, 4, 4, 2], 'a'),

  // ---------- Creatures (left half, mirrored) ----------
  humanoid: p => p.half(1, ['......aa', '.a...aaa', '.aa.aaaa', '..aaaaaa', '...aakaa', '...aaaaa', '....aawa', '....aaaa', '...ddddd', '..addddd', '..a.dddd', '....dddd', '....dd..', '....aa..']),
  beast: p => p.half(1, ['...a....', '...aa...', '...aaaaa', '..aaaaaa', '..aakaaa', '..aaaaaa', '...aaadd', '...aaddk', '....aadd', '...aaaaa', '..aaaaaa', '..aaaaaa', '..aa.aaa', '..aa.aa.']),
  boar: p => SHAPES.beast(p).set(4, 8, 'w').set(11, 8, 'w').set(4, 7, 'w').set(11, 7, 'w'),
  spider: p => p.half(2, ['a.....aa', '.a...aaa', '..a.aaaa', '...aaaaa', 'aaaaakak', '...aaaaa', '..a.aaaa', '.a..aaaa', 'a..a.aaa', '..a...a.', '.a......']),
  treant: p => p.half(1, ['...aaaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaaa', '....dddd', '...ddkdd', '....dddd', '..d.dddk', '.d..dddd', '....dddd', '...ddddd', '..dd.ddd']),
  wisp: p => p.half(1, ['.......a', '......aa', '...a..aa', '...a.aaa', '....aaaa', '...aaaaa', '..aaaaaa', '..aaakaa', '..aaaaaa', '..aaaaaa', '...aaaaa', '....aaaa', '......aa']),
  skeleton: p => p.half(1, ['....aaaa', '...aaaaa', '...akkaa', '...aaaaa', '....akak', '.....aaa', '..aaaaaa', '..a..aka', '..a.aaaa', '..a..aka', '....aaaa', '....aa..', '....aa..', '...aaa..']),
  ghost: p => p.half(1, ['.....aaa', '...aaaaa', '..aaaaaa', '..aakkaa', '..aakkaa', '..aaaaaa', '..aaaaak', '.aaaaaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aa.aaa.a', 'a...a...']),
  brute: p => p.half(1, ['....aaaa', '...aaaaa', '...akaaa', '.aaaaaaa', 'aaaaaaaa', 'aaaaaddd', 'aaa.addd', 'aaa.addd', 'aa..aaaa', 'aa..aaaa', '....aaa.', '....aaa.', '...aaaa.', '...aaaa.']),
  imp: p => p.half(2, ['a.....a.', 'aa....aa', 'aaa..aaa', 'aaaa.aaa', 'aaaaaaka', '.aaaaaaa', '..aa.aaa', '.....aaa', '....aaaa', '....aa..', '...aa...']),
  serpent: p => p.half(1, ['.....aaa', '....aaaa', '....akaa', '....aaaa', '.....aar', '....aaa.', '..aaaaa.', '.aaaaaaa', '.aaaaddd', '..aaaaaa', 'aaaaaaaa', 'aaaddddd', '.aaaaaaa']),
  dragon: p => p.half(1, ['..a.....', '..aa..a.', 'a..a.aaa', 'aa..aaaa', 'aaa.akaa', 'aaaaaaaa', 'aaaaaadd', 'aaa.aadk', '.aa.aaaa', '....addd', '...aaddd', '...aaddd', '..aaa.aa', '..aa..aa']),
  owl: p => p.half(1, ['..aa....', '..aaaaaa', '..awwwaa', '..awkwaa', '..awwway', '..aaaaay', '.aaadddd', '.aaadddd', '.aaadddd', '..aadddd', '...aaddd', '....yy..']),
  slime: p => p.half(5, ['.....aaa', '...aaaaa', '..aaaaaa', '.aaaakaa', '.aaaakaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaaa']),
  wizard: p => p.half(0, ['......aa', '.....aaa', '.....aaa', '....aaaa', '...aaaaa', '..aaaaaa', '....dddd', '....ddkd', '....wwww', '...awwww', '..aaaaww', '..aaaaaa', '..aaaaaa', '...aaaaa', '..aaaaaa'])
    .rect(4, 5, 8, 1, 'y').line(14, 4, 14, 14, 'n').disc(14, 2, 1, 'y'),
};

function art(shape, main, second = 'stone', mark) {
  const p = new Px();
  SHAPES[shape](p);
  if (mark) mark(p);
  p.finish();
  return { frames: [p, p.bob()], main, second };
}
const memo = new Map();
const once = (key, make) => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };

// ---------- Items ----------
const FISH = new Set(['minnow', 'crayfish', 'trout', 'pike', 'ghostfish', 'icefin', 'lavaeel', 'fenray', 'skysalmon']);
const ITEM_SHAPE = {
  marshleaf: 'leaf', whisperbloom: 'leaf', nightshade: 'leaf', dragonthistle: 'leaf', gravemoss: 'leaf',
  cave_mushroom: 'mushroom', frostcap: 'mushroom', wild_garlic: 'bulb', emberroot: 'bulb', thornberry: 'berry', herb_seed: 'seed',
  dragonglass: 'ore', mana_shard: 'crystal', rough_gem: 'gem', cut_gem: 'gem', star_sapphire: 'gem',
  bones: 'bone', bat_wing: 'wing', beast_fang: 'fang', fish_scales: 'scales', pearl: 'pearl',
  goblin_tooth: 'tooth', spider_silk: 'silk', grave_dust: 'dust', astral_dust: 'dust', yeti_fur: 'fur', magma_core: 'core', hag_eye: 'eye', drake_claw: 'claw',
  runic_ink: 'ink', hatching_tonic: 'potion', beast_biscuit: 'biscuit', hearty_treat: 'biscuit', royal_treat: 'biscuit', gold: 'coin',
};
function itemShape(it) {
  const id = it.id;
  if (ITEM_SHAPE[id]) return ITEM_SHAPE[id];
  if (it.tool) return id.split('_')[0];
  if (it.buff) return it.buff.slot === 'feast' ? 'stew' : it.buff.effects.some(e => e.on === 'combat') ? 'flask' : 'potion';
  if (id.endsWith('_ore')) return 'ore';
  if (id.endsWith('_crystal')) return 'crystal';
  if (id.endsWith('_rune')) return 'rune';
  if (id.endsWith('_egg') || id.startsWith('dragon_egg')) return 'egg';
  if (id.startsWith('essence_')) return 'essence';
  if (id.startsWith('raw_')) return FISH.has(id.slice(4)) ? 'fish' : 'meat';
  if (id.startsWith('cooked_')) return FISH.has(id.slice(7)) ? 'cookedfish' : 'cookedmeat';
  if (TIER_HIDES.includes(id)) return 'hide';
  return 'essence';
}
export function itemArt(itemId) {
  return once('i:' + itemId, () => {
    const it = ITEM_BY_ID[itemId] || { id: itemId, color: '#e0b040' };
    const shape = itemShape(it);
    return art(shape, it.color, shape === 'stew' ? 'brown' : 'stone');
  });
}
void FOODS;

// ---------- Gear ----------
export const gearArt = baseId => once('g:' + baseId, () => { const b = GEAR_BY_ID[baseId]; return art(b.slot, b.color); });

// ---------- Skills ----------
const SKILL_SHAPE = { herbalism: 'leaf', mining: 'pickaxe', hunting: 'fang', fishing: 'fish', alchemy: 'potion', enchanting: 'gem', runecrafting: 'rune', cooking: 'stew', spellcasting: 'staff', taming: 'egg' };
export const skillArt = skill => once('s:' + skill.id, () => art(SKILL_SHAPE[skill.id] || 'essence', skill.color, skill.id === 'cooking' ? 'brown' : 'stone'));

// ---------- Monsters: [shape, main colour, second colour] ----------
const MONSTER_ART = {
  goblin_runt: ['humanoid', 'moss', 'brown'], cave_rat: ['beast', 'brown', 'bone'], goblin_slinger: ['humanoid', 'moss', 'ember'], goblin_shaman: ['humanoid', 'teal', 'violet'], grukk: ['humanoid', 'moss', 'red'],
  dire_wolf: ['beast', 'stone', 'bone'], giant_spider: ['spider', 'violet'], thornling: ['treant', 'moss', 'brown'], wood_wisp: ['wisp', 'teal'], elder_treant: ['treant', 'teal', 'brown'],
  skeleton: ['skeleton', 'bone'], ghoul: ['humanoid', 'stone', 'brown'], wraith: ['ghost', 'violet'], bone_mage: ['skeleton', 'bone'], lich_varnak: ['skeleton', 'cyan'],
  ice_wolf: ['beast', 'cyan', 'bone'], yeti: ['brute', 'bone', 'cyan'], frost_wisp: ['wisp', 'cyan'], ice_troll: ['brute', 'cyan', 'stone'], hrimgar: ['brute', 'blue', 'bone'],
  magma_imp: ['imp', 'ember'], ash_hound: ['beast', 'stone', 'ember'], fire_elemental: ['wisp', 'ember'], obsidian_golem: ['brute', 'stone', 'violet'], forge_tyrant: ['brute', 'ember', 'gold'],
  bog_hag: ['humanoid', 'moss', 'violet'], shade: ['ghost', 'stone'], venom_hydra: ['serpent', 'moss', 'gold'], nightstalker: ['beast', 'violet', 'stone'], hollow_king: ['ghost', 'magenta'],
  wyvern: ['dragon', 'teal', 'bone'], drake_whelp: ['dragon', 'cyan', 'bone'], stormwing: ['imp', 'blue'], elder_drake: ['dragon', 'violet', 'stone'], vyraxis: ['dragon', 'ember', 'gold'],
  star_wisp: ['wisp', 'gold'], void_stalker: ['beast', 'violet', 'magenta'], comet_drake: ['dragon', 'ember', 'bone'], astral_titan: ['brute', 'violet', 'gold'], the_unmaker: ['ghost', 'blue'],
  d_skarn: ['spider', 'moss'], d_arachne: ['spider', 'magenta'], d_colossus: ['skeleton', 'bone'], d_isvald: ['dragon', 'blue', 'bone'], d_azmar: ['brute', 'red', 'gold'],
  d_queen: ['ghost', 'violet'], d_kaldrath: ['dragon', 'red', 'gold'], d_eclipse: ['wisp', 'gold'],
};
const crown = p => p.rect(6, 0, 4, 1, 'y').set(6, 0, 'y').set(9, 0, 'y');
export function monsterArt(m) {
  return once('m:' + m.id, () => {
    const [shape, main, second] = MONSTER_ART[m.id] || ['wisp', m.color];
    return art(shape, main, second, m.id === 'bone_mage' ? p => p.line(14, 4, 14, 13, 'n').set(14, 3, 'p') : m.id === 'lich_varnak' || m.id === 'hollow_king' ? crown : null);
  });
}

// ---------- Pets ----------
const PET_SHAPE = { wolf: 'beast', owl: 'owl', slime: 'slime', boar: 'boar', serpent: 'serpent', sprite: 'imp', golem: 'brute', dragon: 'dragon' };
const PET_SECOND = { wolf: 'bone', owl: 'bone', slime: 'teal', boar: 'bone', serpent: 'gold', sprite: 'gold', golem: 'brown', dragon: 'bone' };
const ELEMENT_RAMP = { fire: 'ember', frost: 'cyan', arcane: 'violet', nature: 'moss', shadow: 'stone' };
const FORM_RAMP = {
  wolf: { a: 'cyan', a1: 'blue', a2: 'cyan', b: 'brown', b1: 'gold', b2: 'red' }, owl: { a: 'violet', a1: 'blue', a2: 'violet', b: 'stone', b1: 'gold', b2: 'magenta' },
  slime: { a: 'teal', a1: 'blue', a2: 'magenta', b: 'gold', b1: 'gold', b2: 'ember' }, boar: { a: 'moss', a1: 'gold', a2: 'moss', b: 'stone', b1: 'stone', b2: 'red' },
  serpent: { a: 'moss', a1: 'teal', a2: 'moss', b: 'blue', b1: 'blue', b2: 'cyan' }, sprite: { a: 'cyan', a1: 'violet', a2: 'magenta', b: 'ember', b1: 'gold', b2: 'red' },
  golem: { a: 'ember', a1: 'cyan', a2: 'magenta', b: 'stone', b1: 'violet', b2: 'blue' },
};
// Evolved forms wear one or two gold pips so the stage reads at a glance.
const pips = stage => p => { if (stage >= 1) p.set(1, 1, 'y'); if (stage >= 2) p.set(3, 1, 'y'); };
export function petArt(pet) {
  return once(`p:${pet.family}:${pet.form}:${pet.element || ''}`, () => {
    const main = pet.element ? ELEMENT_RAMP[pet.element] : FORM_RAMP[pet.family]?.[pet.form] || FAMILIES[pet.family].color;
    return art(PET_SHAPE[pet.family], main, PET_SECOND[pet.family], pips(formStage(pet.form)));
  });
}

export const wizardArt = () => once('wizard', () => art('wizard', 'violet', 'brown'));
export const shapeArt = (shape, main, second) => once(`x:${shape}:${main}:${second}`, () => art(shape, main, second));
