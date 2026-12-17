// Words and the water stamp on top of the picture, on screen and in downloads
import { wrap } from './yeti.js';
const INK = '#17210f';
export const FONTS = { melt: '"Lilita One"', plain: '"Familjen Grotesk Variable"', tag: '"Familjen Grotesk Variable"' };

export function overlay(x, w, h, look, { stamp = '', by = '', site = '', brand = false, box = null, onSign = false } = {}) {
  const b = box || { x: 0, y: 0, w, h }, text = look.caption.trim();
  const tall = brand && b.h > b.w * 1.5; // stories have buttons on top and at the bottom
  x.save();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (text && !onSign) {
    const max = b.w * 0.88, say = text;
    let s = b.w * (look.style === 'melt' ? 0.105 : 0.085), lines;
    const lh = look.style === 'melt' ? 1 : look.style === 'tag' ? 1.32 : 1;
    for (; s > 12; s *= 0.94) { x.font = `${look.style === 'melt' ? 400 : 700} ${s}px ${FONTS[look.style]}, sans-serif`; lines = wrap(x, say, max); if (s > b.w * 0.045 && say.split(/\s+/).some((v) => x.measureText(v).width > max)) continue; if (lines.length <= 3 && lines.length * s * lh < b.w * 0.24 && lines.every((l) => x.measureText(l).width <= max)) break; }
    const cx = b.x + b.w / 2, top = b.y + (tall ? b.h * 0.125 : b.w * 0.045) + (s * lh) / 2;
    lines.forEach((l, i) => {
      const y = top + i * s * lh;
      if (look.style === 'tag') { const tw = x.measureText(l).width + s * 0.7; x.fillStyle = i % 2 ? '#ffffff' : '#ffc60a'; x.save(); x.translate(cx, y); x.rotate(i % 2 ? 0.014 : -0.018); x.beginPath(); x.roundRect(-tw / 2, -s * 0.62, tw, s * 1.24, s * 0.22); x.fill(); x.fillStyle = INK; x.fillText(l, 0, s * 0.04); x.restore(); } else { x.strokeStyle = INK; x.lineWidth = s * 0.16; x.strokeText(l, cx, y); x.fillStyle = '#fff'; x.fillText(l, cx, y); }
    });
  }
  let foot = b.y + b.h * (tall ? 0.845 : 0.968);
  if (brand) {
    const s = b.w * 0.029; x.textAlign = 'center'; x.lineWidth = s * 0.3; x.strokeStyle = INK; x.fillStyle = '#fff';
    const line = ['YETI STUDIO', by && 'by ' + by, site].filter(Boolean).join('   ');
    x.font = `400 ${s}px "Climate Crisis Variable", sans-serif`; const name = 'YETI STUDIO', rest = line.slice(name.length), nw = x.measureText(name).width;
    x.font = `700 ${s * 1.15}px ${FONTS.plain}, sans-serif`; const rw = rest ? x.measureText(rest).width : 0, left = b.x + (b.w - nw - rw) / 2; x.textAlign = 'left';
    if (rest) { x.strokeText(rest, left + nw, foot); x.fillText(rest, left + nw, foot); }
    x.font = `400 ${s}px "Climate Crisis Variable", sans-serif`; x.strokeText(name, left, foot); x.fillText(name, left, foot);
    foot -= s * 2.6;
  }
  if (stamp) {
    const s = b.w * 0.043; x.save(); x.translate(b.x + b.w / 2, foot - s * 0.4); x.rotate(-0.03); x.font = `700 ${s}px ${FONTS.plain}, sans-serif`; x.textAlign = 'left';
    const tw = x.measureText(stamp).width, bw = tw + s * 2.9, bx = -bw / 2;
    x.fillStyle = '#0a72c4'; x.strokeStyle = '#fff'; x.lineWidth = s * 0.16; x.beginPath(); x.roundRect(bx, -s, bw, s * 2, s); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); const dx = bx + s * 1.15; x.moveTo(dx, -s * 0.62); x.bezierCurveTo(dx + s * 0.2, -s * 0.2, dx + s * 0.42, 0, dx + s * 0.42, s * 0.2); x.arc(dx, s * 0.2, s * 0.42, 0, Math.PI); x.bezierCurveTo(dx - s * 0.42, 0, dx - s * 0.2, -s * 0.2, dx, -s * 0.62); x.fill();
    x.fillText(stamp, bx + s * 1.95, s * 0.05); x.restore();
  }
  x.restore();
}
