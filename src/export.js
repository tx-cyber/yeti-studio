// Turns the stage into a file: a photo, or a clip with the beat under it
import { overlay } from './poster.js';
import { BPM } from './moves.js';

export const SIZES = { tall: { name: 'Story', w: 1080, h: 1920 }, square: { name: 'Post', w: 1080, h: 1080 } };
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4D0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
export const videoType = () => (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? null : TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || null);
export const margins = (w, h, look, onSign) => ({ left: w * 0.03, right: w * 0.03, top: w === h ? h * (look.caption.trim() && !onSign ? 0.2 : 0.04) : h * (look.caption.trim() && !onSign ? 0.24 : 0.12), bottom: w === h ? h * 0.13 : h * 0.2 });

const quiet = (stage, f) => { const v = stage.view, was = { ...v }; Object.assign(v, { dist: 1, td: 1 }); f(); Object.assign(v, was); };
export function photo(stage, yeti, look, size, o) {
  const { w, h } = SIZES[size], c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = w; c.height = h;
  yeti.hint = false; yeti.sign(look.caption);
  quiet(stage, () => stage.shoot(w, h, (src) => x.drawImage(src, 0, 0), margins(w, h, look, o.onSign)));
  overlay(x, w, h, look, { ...o, brand: true });
  yeti.hint = true; yeti.sign(look.caption);
  return c;
}
export const blobOf = (c) => new Promise((r) => c.toBlob(r, 'image/png'));

export async function snapshot(stage, yeti, look, o) {
  const canvas = photo(stage, yeti, look, 'square', o);
  const blob = await blobOf(canvas);
  const dataUrl = canvas.toDataURL('image/png');
  return { canvas, blob, dataUrl };
}

// Real time, 16 beats, a perfect loop for the moves. `loop` hands the frames over to us while it runs.
export function film(stage, look, size, o, beat, { small, onProgress, takeOver }) {
  const type = videoType();
  if (!type) return Promise.reject(new Error('This browser cannot record video. Try Chrome, or save a photo.'));
  const k = small ? 2 / 3 : 1, w = Math.round((SIZES[size].w * k) / 2) * 2, h = Math.round((SIZES[size].h * k) / 2) * 2;
  const c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }), top = document.createElement('canvas');
  c.width = top.width = w; c.height = top.height = h;
  overlay(top.getContext('2d'), w, h, look, { ...o, brand: true });
  const m = margins(w, h, look, o.onSign), was = beat.on;
  beat.play();
  const stream = c.captureStream(30);
  beat.tap.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: small ? 6e6 : 1e7 }), parts = [], long = (16 * 60) / BPM;
  return new Promise((ok, no) => {
    let from = 0, done = false;
    const finish = (err) => { if (done) return; done = true; release(); if (!was) beat.stop(); stage.unfilm(); if (err) no(err); };
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    rec.onerror = (e) => finish(e.error || new Error('The recording stopped.'));
    const away = () => { if (document.hidden && !done) { finish(new Error('Keep this page open while he is filmed. Try again.')); try { rec.stop(); } catch { /* not started */ } } };
    document.addEventListener('visibilitychange', away);
    rec.onstop = () => { document.removeEventListener('visibilitychange', away); stream.getVideoTracks().forEach((q) => q.stop()); ok({ blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' }); };
    stage.film(w, h, m);
    const release = takeOver(() => { try {
      quiet(stage, () => stage.drawFilm()); x.drawImage(stage.renderer.domElement, 0, 0); x.drawImage(top, 0, 0);
      if (rec.state === 'inactive' && !done) { rec.start(500); from = performance.now(); }
      const t = (performance.now() - from) / 1000; onProgress(Math.min(1, t / long));
      if (t >= long && !done) { finish(); rec.stop(); } } catch (e) { finish(e); }
    });
  });
}
export function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
