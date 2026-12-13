'use strict';
// Dịch timeline của Xưởng Video thành lệnh FFmpeg.
const { spawn } = require('child_process');

const n3 = x => (+x).toFixed(3);

// Bộ lọc màu: khớp gần đúng với CSS filter dùng trong khung xem trước.
const PRESETS = {
  none: {},
  vivid: { sat: 1.5, con: 1.08 },
  warm: { sepia: 0.25, sat: 1.15, hue: -8 },
  cool: { hue: 12, sat: 0.9, bri: 1.03 },
  bw: { gray: true, con: 1.1 },
  vint: { sepia: 0.45, con: 0.9, bri: 1.05 }
};
function colorChain(fx = {}) {
  const p = PRESETS[fx.p] || {};
  const out = [];
  const bri = (fx.b ?? 100) / 100 * (p.bri || 1);
  const con = (fx.c ?? 100) / 100 * (p.con || 1);
  const sat = (fx.s ?? 100) / 100 * (p.sat || 1) * (p.gray ? 0 : 1);
  if (Math.abs(bri - 1) > 0.001) out.push(`colorchannelmixer=rr=${n3(bri)}:gg=${n3(bri)}:bb=${n3(bri)}`);
  if (Math.abs(con - 1) > 0.001 || Math.abs(sat - 1) > 0.001) out.push(`eq=contrast=${n3(con)}:saturation=${n3(sat)}`);
  if (p.sepia) {
    const k = 1 - p.sepia;
    const m = [0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k];
    out.push(`colorchannelmixer=rr=${n3(m[0])}:rg=${n3(m[1])}:rb=${n3(m[2])}:gr=${n3(m[3])}:gg=${n3(m[4])}:gb=${n3(m[5])}:br=${n3(m[6])}:bg=${n3(m[7])}:bb=${n3(m[8])}`);
  }
  if (p.hue) out.push(`hue=h=${p.hue}`);
  return out;
}
const even = x => Math.max(2, Math.round(x / 2) * 2);

function audioChain(label, a) {
  const f = [`${label}asetpts=PTS-STARTPTS`, 'aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo', `volume=${n3(a.vol ?? 1)}`];
  if (a.fin) f.push(`afade=t=in:st=0:d=${n3(a.fin)}`);
  if (a.fout) f.push(`afade=t=out:st=${n3(Math.max(0, a.d - a.fout))}:d=${n3(a.fout)}`);
  f.push(`atrim=duration=${n3(a.d)}`);
  const ms = Math.round(a.at * 1000);
  if (ms > 0) f.push(`adelay=${ms}:all=1`);
  return f.join(',');
}

/**
 * spec: { W, H, T, fps,
 *   segments: [{kind:'gap'|'video'|'image', at, d, path, ss, fit, fx, fin, fout, vol}],
 *   audios:   [{path, ss, d, at, vol, fin, fout}],
 *   overlays: [{kind:'video'|'image', path, ss, d, at, x, y, scale, opacity, fx, fin, fout}],
 *   texts:    [{at, d, fin, fout}] }   // texts[i] ứng với pngPaths[i]
 */
function buildArgs(spec, pngPaths, audioMap, out, filterFile) {
  const { W, H, T } = spec;
  const fps = spec.fps || 30;
  const inputs = [], fl = [], vlab = [], alab = [];
  let n = 0;
  const addInput = arr => { inputs.push(...arr); return n++; };

  spec.segments.forEach((s, i) => {
    if (s.kind === 'gap') {
      fl.push(`color=c=black:s=${W}x${H}:r=${fps}:d=${n3(s.d)},format=yuv420p,setsar=1[s${i}]`);
      vlab.push(`[s${i}]`);
      return;
    }
    const k = s.kind === 'image'
      ? addInput(['-loop', '1', '-framerate', String(fps), '-t', n3(s.d), '-i', s.path])
      : addInput(['-ss', n3(s.ss), '-t', n3(s.d), '-i', s.path]);
    const pre = [`[${k}:v]setpts=PTS-STARTPTS`, `fps=${fps}`, ...colorChain(s.fx)].join(',');
    if (s.fit === 'cover') {
      fl.push(`${pre},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}[c${i}]`);
    } else {
      const sw = even(W / 12), sh = even(H / 12);
      fl.push(`${pre},split[a${i}][b${i}]`);
      fl.push(`[a${i}]scale=${sw}:${sh}:force_original_aspect_ratio=increase,crop=${sw}:${sh},boxblur=3:2,scale=${W}:${H},colorchannelmixer=rr=.5:gg=.5:bb=.5[g${i}]`);
      fl.push(`[b${i}]scale=${W}:${H}:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2[f${i}]`);
      fl.push(`[g${i}][f${i}]overlay=(W-w)/2:(H-h)/2[c${i}]`);
    }
    const post = [`[c${i}]setsar=1`, 'format=yuv420p', `tpad=stop_mode=clone:stop_duration=${n3(s.d)}`, `trim=duration=${n3(s.d)}`, 'setpts=PTS-STARTPTS'];
    if (s.fin) post.push(`fade=t=in:st=0:d=${n3(s.fin)}`);
    if (s.fout) post.push(`fade=t=out:st=${n3(Math.max(0, s.d - s.fout))}:d=${n3(s.fout)}`);
    fl.push(post.join(',') + `[s${i}]`);
    vlab.push(`[s${i}]`);
    if (s.kind === 'video' && audioMap[s.path] && (s.vol ?? 1) > 0) {
      fl.push(audioChain(`[${k}:a]`, s) + `[sa${i}]`);
      alab.push(`[sa${i}]`);
    }
  });
  fl.push(`${vlab.join('')}concat=n=${vlab.length}:v=1:a=0[v0]`);

  let last = 'v0';
  (spec.overlays || []).forEach((o, i) => {
    const k = o.kind === 'image'
      ? addInput(['-loop', '1', '-framerate', String(fps), '-t', n3(o.d), '-i', o.path])
      : addInput(['-ss', n3(o.ss), '-t', n3(o.d), '-i', o.path]);
    const w = even(o.scale * W);
    const f = [`[${k}:v]setpts=PTS-STARTPTS`, `fps=${fps}`, 'format=rgba', ...colorChain(o.fx), `scale=${w}:-2`, 'format=rgba'];
    if ((o.opacity ?? 1) < 0.999) f.push(`colorchannelmixer=aa=${n3(Math.max(0, o.opacity))}`);
    if (o.fin) f.push(`fade=t=in:st=0:d=${n3(o.fin)}:alpha=1`);
    if (o.fout) f.push(`fade=t=out:st=${n3(Math.max(0, o.d - o.fout))}:d=${n3(o.fout)}:alpha=1`);
    f.push(`setpts=PTS+${n3(o.at)}/TB`);
    fl.push(f.join(',') + `[p${i}]`);
    fl.push(`[${last}][p${i}]overlay=x='${n3(o.x * W)}-w/2':y='${n3(o.y * H)}-h/2':eof_action=pass:enable='between(t,${n3(o.at)},${n3(o.at + o.d)})'[q${i}]`);
    last = `q${i}`;
  });
  pngPaths.forEach((p, i) => {
    const t = spec.texts[i];
    const k = addInput(['-loop', '1', '-framerate', String(fps), '-t', n3(t.d), '-i', p]);
    const f = [`[${k}:v]format=rgba`];
    if (t.fin) f.push(`fade=t=in:st=0:d=${n3(t.fin)}:alpha=1`);
    if (t.fout) f.push(`fade=t=out:st=${n3(Math.max(0, t.d - t.fout))}:d=${n3(t.fout)}:alpha=1`);
    f.push(`setpts=PTS-STARTPTS+${n3(t.at)}/TB`);
    fl.push(f.join(',') + `[t${i}]`);
    fl.push(`[${last}][t${i}]overlay=eof_action=pass:enable='between(t,${n3(t.at)},${n3(t.at + t.d)})'[o${i}]`);
    last = `o${i}`;
  });
  fl.push(`[${last}]format=yuv420p[vout]`);

  spec.audios.forEach((a, i) => {
    if (!audioMap[a.path] || (a.vol ?? 1) <= 0) return;
    const k = addInput(['-ss', n3(a.ss), '-t', n3(a.d), '-i', a.path]);
    fl.push(audioChain(`[${k}:a]`, a) + `[xa${i}]`);
    alab.push(`[xa${i}]`);
  });
  if (alab.length) fl.push(`${alab.join('')}amix=inputs=${alab.length}:normalize=0:dropout_transition=0,apad,atrim=duration=${n3(T)}[aout]`);
  else fl.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${n3(T)}[aout]`);

  const filter = fl.join(';\n');
  const args = ['-hide_banner', '-y', ...inputs,
    '-filter_complex_script', filterFile,
    '-map', '[vout]', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart', '-t', n3(T),
    '-progress', 'pipe:1', '-nostats', out];
  return { args, filter };
}

function probeOne(ff, p) {
  return new Promise(res => {
    let err = '';
    const c = spawn(ff, ['-hide_banner', '-i', p], { windowsHide: true });
    c.stderr.on('data', d => { err += d; });
    c.on('error', () => res(false));
    c.on('close', () => res(/Stream #\d+:\d+.*: Audio:/.test(err)));
  });
}
async function probeAudio(ff, paths) {
  const map = {};
  await Promise.all(paths.map(async p => { map[p] = await probeOne(ff, p); }));
  return map;
}

function runFfmpeg(ff, args, T, onProgress, onJob) {
  return new Promise(res => {
    let log = '', canceled = false, buf = '';
    const c = spawn(ff, args, { windowsHide: true });
    onJob({ kill: () => { canceled = true; c.kill('SIGKILL'); } });
    c.stdout.on('data', d => {
      buf += d;
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) {
        const m = /^out_time_us=(\d+)/.exec(l) || /^out_time_ms=(\d+)/.exec(l);
        if (m) onProgress(Math.min(1, +m[1] / 1e6 / T));
      }
    });
    c.stderr.on('data', d => { log = (log + d).slice(-20000); });
    c.on('error', e => res({ ok: false, log: String(e) }));
    c.on('close', code => res({ ok: code === 0 && !canceled, canceled, log }));
  });
}

module.exports = { buildArgs, probeAudio, runFfmpeg, colorChain };
