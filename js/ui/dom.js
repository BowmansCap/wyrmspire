// Small DOM helpers shared by every screen.
import { ITEM_BY_ID } from '../data/items.js';

// h('div.card.big', { onclick }, child, 'text', ...)
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    kids.unshift(props); props = null;
  }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

// Placeholder sprite: a coloured tile with a letter. Replaced by pixel art in the art stage.
export function tile(color, glyph, size = '') {
  return h('span.tile' + (size ? '.' + size : ''), { style: `--c:${color}` }, glyph);
}
export function itemTile(itemId, size) {
  const it = ITEM_BY_ID[itemId];
  return tile(it.color, it.name[0], size);
}

export function fmt(n) {
  n = Math.floor(n);
  if (n < 100_000) return n.toLocaleString('en-GB');
  if (n < 1e6) return (n / 1e3).toFixed(1) + 'k';
  if (n < 1e9) return (n / 1e6).toFixed(2) + 'M';
  return (n / 1e9).toFixed(2) + 'B';
}

export function fmtTime(ms) {
  const s = Math.floor(ms / 1000);
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  if (hh) return `${hh}h ${mm}m`;
  if (mm) return `${mm}m ${ss}s`;
  return `${ss}s`;
}

export function toast(text, kind = '') {
  const root = document.getElementById('toasts');
  const t = h('div.toast' + (kind ? '.' + kind : ''), text);
  root.append(t);
  while (root.children.length > 3) root.firstChild.remove();
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3000);
}

// Bottom sheet. Returns a close function.
export function sheet(title, body, { dismissable = true } = {}) {
  const root = document.getElementById('modal-root');
  const close = () => wrap.remove();
  const wrap = h('div.sheet-wrap', { onclick: e => { if (dismissable && e.target === wrap) close(); } },
    h('div.sheet', { role: 'dialog', 'aria-label': title },
      h('div.sheet-head', h('h2', title), dismissable && h('button.icon-btn', { onclick: close, 'aria-label': 'Close' }, '✕')),
      h('div.sheet-body', body)));
  root.append(wrap);
  return close;
}

export function confirmSheet(title, message, yesLabel, onYes, danger = false) {
  const close = sheet(title, [
    h('p', message),
    h('div.row',
      h('button.btn', { onclick: () => close() }, 'Cancel'),
      h('button.btn' + (danger ? '.danger' : '.primary'), { onclick: () => { close(); onYes(); } }, yesLabel)),
  ]);
}

// ---------- Placeholder sprites for gear, monsters and actions ----------
import { GEAR_BY_ID, RARITIES, SLOT_BY_ID } from '../data/gear.js';

export function gearTile(g, size = '') {
  const base = GEAR_BY_ID[g.base], t = tile(base.color, SLOT_BY_ID[base.slot].glyph, size);
  t.classList.add('gear');
  t.style.setProperty('--r', RARITIES[g.rarity].color);
  return t;
}
export const baseTile = (baseId, size = '') => tile(GEAR_BY_ID[baseId].color, SLOT_BY_ID[GEAR_BY_ID[baseId].slot].glyph, size);
export function monsterTile(m, size = '') {
  const t = tile(m.color, m.name.replace(/^The /, '')[0], size);
  t.classList.add('monster');
  if (m.boss || m.dboss) t.classList.add('boss');
  return t;
}
export const actionTile = (a, size = '') => a.gear ? baseTile(a.gear, size) : itemTile(a.out[0].item, size);

// ---------- Placeholder sprite for pets ----------
import { FAMILIES } from '../data/pets.js';
export function petTile(pet, size = '') {
  const t = tile(pet.element ? ({ fire: '#e0603c', frost: '#9ad8f0', arcane: '#6ac4e0', nature: '#6fae4a', shadow: '#9a6ad0' })[pet.element] : FAMILIES[pet.family].color,
    FAMILIES[pet.family].name[0], size);
  t.classList.add('pet');
  return t;
}
