// Small DOM helpers shared by every screen.
import { paint } from '../art/pixels.js';
import { itemArt, gearArt, skillArt, monsterArt, petArt, wizardArt, shapeArt } from '../art/sprites.js';
import { pixelText } from '../art/font.js';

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
  const flat = kids.flat().filter(k => k != null && k !== false);
  // Headings are drawn in the pixel font when they are plain text.
  if ((spec === 'h3.group' || spec === 'h2' || spec === 'h3') && flat.length && flat.every(k => !(k instanceof Node))) {
    const col = /color:\s*(#[0-9a-f]{6})/i.exec(el.style.cssText || props?.style || '');
    return pixelText(el, flat.join(''), { color: col ? col[1] : spec === 'h3.group' ? '#a79cc0' : '#f0c04a' });
  }
  for (const kid of flat) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

// A plain coloured badge with a letter or number (zone numbers, talent nodes, ranks).
export function tile(color, glyph, size = '') {
  return h('span.tile' + (size ? '.' + size : ''), { style: `--c:${color}` }, glyph);
}
// A pixel-art sprite. Sizes are whole multiples of 16 so pixels stay square: 32, lg 48, xl 64.
export function sprite(art, size = '', anim = false) {
  return h('span.tile.spr' + (size ? '.' + size : '') + (anim ? '.anim' : ''), { style: `--spr:url(${paint(art.frames, art.main, art.second)})` });
}
export const itemTile = (itemId, size) => sprite(itemArt(itemId), size);
export const skillTile = (skill, size, anim) => sprite(skillArt(skill), size, anim);
export const wizardTile = size => sprite(wizardArt(), size, true);
export const shapeTile = (shape, color, size) => sprite(shapeArt(shape, color, 'stone'), size);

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

// ---------- Sprites for gear, monsters, actions and pets ----------
import { GEAR_BY_ID, RARITIES } from '../data/gear.js';

export function gearTile(g, size = '') {
  const t = sprite(gearArt(g.base), size);
  t.classList.add('gear');
  t.style.setProperty('--r', RARITIES[g.rarity].color);
  return t;
}
export const baseTile = (baseId, size = '') => sprite(gearArt(baseId), size);
export function monsterTile(m, size = '') {
  const t = sprite(monsterArt(m), size, true);
  if (m.boss || m.dboss) t.classList.add('boss');
  return t;
}
export const actionTile = (a, size = '') => a.gear ? baseTile(a.gear, size) : itemTile(a.out[0].item, size);
export const petTile = (pet, size = '') => sprite(petArt(pet), size, true);
