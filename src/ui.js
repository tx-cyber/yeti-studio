// Small helpers for the panel
import sheet from './assets/thumbs.webp'; import looks from './assets/looks.webp'; import map from './assets/thumbs.json';

export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
export const on = (v) => (v ? 'true' : 'false');
const cell = (i, cols, rows, url) => `--sheet:url("${url}");--size:${cols * 100}% ${rows * 100}%;--at:${cols > 1 ? ((i % cols) / (cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(i / cols) / (rows - 1)) * 100 : 0}%`;
export const thumb = (key) => (key.startsWith('look-') ? cell(+key.slice(5), 3, 2, looks) : cell(map.map[key], map.cols, map.rows, sheet));
export const pick = (key, name, chosen, go, full) => h('button', { class: 'pick' + (full ? ' full' : '') + (key ? '' : ' none'), 'aria-pressed': on(chosen), 'aria-label': name, onclick: go }, h('i', { style: key ? thumb(key) : '' }), full === 'bare' ? null : h('span', {}, name));
export const grid = (cols, ...kids) => h('div', { class: 'grid', style: `--cols:${cols}` }, kids);
export const dots = (list, now, go, free) => h('div', { class: 'dots' }, list.map((c) => h('button', { style: `--c:${c}`, 'aria-pressed': on(c === now), 'aria-label': 'Colour ' + c, onclick: () => go(c) })), free && h('label', { title: 'Any colour' }, h('input', { type: 'color', 'aria-label': 'Any colour', value: now, oninput: (e) => go(e.target.value, true) })));
export const go = (text, f, o = {}) => h('button', { class: 'go ' + (o.class || ''), onclick: f, disabled: !!o.off }, h('span', {}, text));
const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="#17210f" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = { sound: I('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="#17210f"/><path d="M15.5 9a4.2 4.2 0 010 6M18.3 6.5a8 8 0 010 11"/>'), mute: I('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="#17210f"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'), dice: I('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.7 8.7h.01M15.3 8.7h.01M12 12h.01M8.7 15.3h.01M15.3 15.3h.01" stroke-width="3.2"/>'), undo: I('<path d="M8 5L4 9l4 4"/><path d="M4.5 9H14a5.5 5.5 0 010 11h-3"/>') };
export function tool(icon, label, f) { const b = h('button', { class: 'tool', 'aria-label': label, title: label, onclick: f }); b.innerHTML = ICON[icon]; return b; }
