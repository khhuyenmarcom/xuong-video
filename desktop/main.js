'use strict';
// Xưởng Video – tiến trình chính của app desktop (Electron)
const { app, BrowserWindow, protocol, ipcMain, dialog, shell, Menu, net, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { Readable } = require('stream');
const { pathToFileURL } = require('url');
const { buildArgs, probeAudio, runFfmpeg } = require('./render');

// Tên tệp bên trong app không dấu (macOS cần vậy); giữ thư mục dữ liệu cũ có dấu.
app.setName('Xưởng Video');
app.setPath('userData', path.join(app.getPath('appData'), 'Xưởng Video'));

protocol.registerSchemesAsPrivileged([
  { scheme: 'xv', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const ROOT = path.join(__dirname, '..');
const EXT = 'xvp';
let win = null;
let current = null;          // đường dẫn file dự án đang mở
let pendingOpen = null;      // file .xvp mở bằng nhấp đúp trước khi cửa sổ sẵn sàng
let job = null;              // tiến trình xuất video đang chạy
const allowed = new Set();   // file media người dùng đã chọn

const ffmpegPath = () => require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked');
const statePath = () => path.join(app.getPath('userData'), 'state.json');
const projDir = () => path.join(app.getPath('documents'), 'Xưởng Video');

async function readState() { try { return JSON.parse(await fsp.readFile(statePath(), 'utf8')); } catch { return { recent: [] }; } }
async function writeState(s) { await fsp.mkdir(path.dirname(statePath()), { recursive: true }); await fsp.writeFile(statePath(), JSON.stringify(s)); }
async function remember(p) {
  const s = await readState();
  s.last = p;
  s.recent = [p, ...(s.recent || []).filter(x => x !== p)].slice(0, 10);
  await writeState(s);
  buildMenu(s.recent);
}
async function writeAtomic(p, data) {
  await fsp.mkdir(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp';
  await fsp.writeFile(tmp, data);
  await fsp.rename(tmp, p);
}
const nameOf = p => path.basename(p, '.' + EXT);
function setTitle() { if (win) win.setTitle((current ? nameOf(current) + ' — ' : '') + 'Xưởng Video'); }

/* ---------- giao thức xv:// : trang app + file media (có hỗ trợ tua) ---------- */
const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
async function serveFile(f, req) {
  const st = await fsp.stat(f);
  const size = st.size;
  const type = MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.get('range');
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m && (m[1] || m[2])) {
    let s, e;
    if (m[1]) { s = +m[1]; e = m[2] ? Math.min(+m[2], size - 1) : size - 1; }
    else { s = Math.max(0, size - +m[2]); e = size - 1; }
    if (s >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    return new Response(Readable.toWeb(fs.createReadStream(f, { start: s, end: e })), {
      status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${size}`, 'Content-Length': String(e - s + 1), 'Accept-Ranges': 'bytes' }
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(f)), { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
}
function handleProtocol() {
  protocol.handle('xv', async req => {
    const u = new URL(req.url);
    if (u.host !== 'app') return new Response('Not found', { status: 404 });
    if (u.pathname.startsWith('/__media/')) {
      const f = decodeURIComponent(u.pathname.slice('/__media/'.length));
      if (!allowed.has(f)) return new Response('Forbidden', { status: 403 });
      try { return await serveFile(f, req); } catch { return new Response('Not found', { status: 404 }); }
    }
    let p = decodeURIComponent(u.pathname);
    if (p === '/') p = '/index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT + path.sep)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
}

/* ---------- cửa sổ + menu ---------- */
function send(action, arg) { if (win) win.webContents.send('menu', action, arg); }
function buildMenu(recent = []) {
  const mac = process.platform === 'darwin';
  const tpl = [
    ...(mac ? [{ label: 'Xưởng Video', submenu: [{ role: 'about', label: 'Giới thiệu Xưởng Video' }, { type: 'separator' }, { role: 'hide', label: 'Ẩn' }, { role: 'hideOthers', label: 'Ẩn ứng dụng khác' }, { type: 'separator' }, { role: 'quit', label: 'Thoát' }] }] : []),
    { label: 'Tệp', submenu: [
      { label: 'Dự án mới', accelerator: 'CmdOrCtrl+N', click: () => send('new') },
      { label: 'Mở dự án…', accelerator: 'CmdOrCtrl+O', click: () => send('open') },
      { label: 'Mở gần đây', submenu: recent.length ? recent.map(p => ({ label: nameOf(p), click: () => send('openPath', p) })) : [{ label: 'Chưa có', enabled: false }] },
      { type: 'separator' },
      { label: 'Lưu thành…', accelerator: 'CmdOrCtrl+Shift+S', click: () => send('saveAs') },
      { label: 'Mở thư mục chứa dự án', click: () => current ? shell.showItemInFolder(current) : shell.openPath(projDir()) },
      { type: 'separator' },
      { label: 'Nhập video, ảnh, nhạc…', accelerator: 'CmdOrCtrl+I', click: () => send('import') },
      { label: 'Xuất video…', accelerator: 'CmdOrCtrl+E', click: () => send('export') },
      ...(mac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Thoát' }])
    ] },
    { label: 'Sửa', submenu: [
      { label: 'Hoàn tác', accelerator: 'CmdOrCtrl+Z', registerAccelerator: false, click: () => send('undo') },
      { label: 'Làm lại', accelerator: 'CmdOrCtrl+Shift+Z', registerAccelerator: false, click: () => send('redo') },
      { type: 'separator' },
      { role: 'cut', label: 'Cắt chữ' }, { role: 'copy', label: 'Sao chép' }, { role: 'paste', label: 'Dán' }, { role: 'selectAll', label: 'Chọn tất cả' }
    ] },
    { label: 'Xem', submenu: [
      { role: 'resetZoom', label: 'Cỡ chữ giao diện mặc định' }, { role: 'zoomIn', label: 'Phóng to giao diện' }, { role: 'zoomOut', label: 'Thu nhỏ giao diện' },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Toàn màn hình' },
      { type: 'separator' }, { role: 'toggleDevTools', label: 'Công cụ chẩn đoán lỗi' }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}
function createWindow() {
  // Vừa với vùng màn hình còn trống (trừ thanh menu và Dock/Taskbar), rồi phóng to.
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1440, wa.width), height: Math.min(900, wa.height), minWidth: 1000, minHeight: 600,
    backgroundColor: '#0d0e11', title: 'Xưởng Video', show: false,
    icon: path.join(ROOT, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.on('page-title-updated', e => { e.preventDefault(); setTitle(); });
  win.loadURL('xv://app/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('xv://app/')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.on('closed', () => { win = null; if (job) job.kill(); });
}

/* ---------- IPC ---------- */
const MEDIA_EXT = ['mp4', 'mov', 'm4v', 'webm', 'mkv', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp3', 'wav', 'm4a', 'aac', 'ogg'];
ipcMain.handle('media-register', async (e, p) => {
  try { const st = await fsp.stat(p); if (!st.isFile()) return false; allowed.add(p); return true; } catch { return false; }
});
ipcMain.handle('pick-media', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Chọn video, ảnh, nhạc', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Video, ảnh, nhạc', extensions: MEDIA_EXT }] });
  if (r.canceled) return [];
  r.filePaths.forEach(p => allowed.add(p));
  return r.filePaths;
});
ipcMain.handle('save-file', async (e, name, data) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), name) });
  if (r.canceled || !r.filePath) return null;
  await fsp.writeFile(r.filePath, typeof data === 'string' ? data : Buffer.from(data));
  return r.filePath;
});
ipcMain.handle('save-frame', async (e, name, data) => {
  const dir = path.join(current ? path.dirname(current) : projDir(), 'Khung hình');
  await fsp.mkdir(dir, { recursive: true });
  const safe = String(name).replace(/[\\/:*?"<>|]/g, '-').slice(0, 120) || 'khung-hinh.png';
  const ext = path.extname(safe) || '.png', base = path.join(dir, path.basename(safe, ext));
  let f = base + ext, i = 2;
  while (fs.existsSync(f)) f = `${base} (${i++})${ext}`;
  await fsp.writeFile(f, Buffer.from(data));
  allowed.add(f);
  return f;
});
ipcMain.handle('reveal', (e, p) => { if (p) shell.showItemInFolder(p); });

ipcMain.handle('proj-save', async (e, json, mode) => {
  if (mode === 'as' || !current) {
    if (mode === 'as') {
      const r = await dialog.showSaveDialog(win, { title: 'Lưu dự án', defaultPath: current || path.join(projDir(), 'Dự án mới.' + EXT), filters: [{ name: 'Dự án Xưởng Video', extensions: [EXT] }] });
      if (r.canceled || !r.filePath) return null;
      current = r.filePath.endsWith('.' + EXT) ? r.filePath : r.filePath + '.' + EXT;
    } else {
      const d = new Date(), p2 = n => String(n).padStart(2, '0');
      let base = path.join(projDir(), `Dự án ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}h${p2(d.getMinutes())}`), f = base + '.' + EXT, i = 2;
      while (fs.existsSync(f)) f = `${base} (${i++}).${EXT}`;
      current = f;
    }
    await remember(current);
  }
  await writeAtomic(current, json);
  setTitle();
  return { path: current, name: nameOf(current) };
});
async function openProject(p) {
  const data = await fsp.readFile(p, 'utf8');
  JSON.parse(data); // kiểm tra hợp lệ
  current = p;
  for (const m of (JSON.parse(data).media || [])) if (m.path) allowed.add(m.path);
  await remember(p);
  setTitle();
  return { path: p, name: nameOf(p), data };
}
ipcMain.handle('proj-open', async (e, p) => {
  if (!p) {
    const r = await dialog.showOpenDialog(win, { title: 'Mở dự án', defaultPath: projDir(), properties: ['openFile'], filters: [{ name: 'Dự án Xưởng Video', extensions: [EXT] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    p = r.filePaths[0];
  }
  try { return await openProject(p); } catch (err) { return { error: String(err.message || err) }; }
});
ipcMain.handle('proj-last', async () => {
  const p = pendingOpen || (await readState()).last;
  pendingOpen = null;
  if (!p || !fs.existsSync(p)) return null;
  try { return await openProject(p); } catch { return null; }
});
ipcMain.handle('proj-new', () => { current = null; setTitle(); return true; });

/* ---------- xuất video bằng FFmpeg ---------- */
ipcMain.handle('export-run', async (e, spec, pngs) => {
  if (job) return { error: 'busy' };
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const suggested = (current ? nameOf(current) : 'video') + `-${p2(d.getDate())}${p2(d.getMonth() + 1)}-${p2(d.getHours())}${p2(d.getMinutes())}.mp4`;
  const r = await dialog.showSaveDialog(win, { title: 'Lưu video', defaultPath: path.join(current ? path.dirname(current) : app.getPath('videos'), suggested), filters: [{ name: 'Video MP4', extensions: ['mp4'] }] });
  if (r.canceled || !r.filePath) return { canceled: true };
  const out = r.filePath.toLowerCase().endsWith('.mp4') ? r.filePath : r.filePath + '.mp4';
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'xv-'));
  try {
    const pngPaths = [];
    for (let i = 0; i < pngs.length; i++) { const f = path.join(tmp, `t${i}.png`); await fsp.writeFile(f, Buffer.from(pngs[i])); pngPaths.push(f); }
    const ff = ffmpegPath();
    const paths = [...new Set([...spec.segments, ...spec.audios].filter(s => s.path).map(s => s.path))];
    const audioMap = await probeAudio(ff, paths);
    const filterFile = path.join(tmp, 'filter.txt');
    const { args, filter } = buildArgs(spec, pngPaths, audioMap, out, filterFile);
    await fsp.writeFile(filterFile, filter);
    const res = await runFfmpeg(ff, args, spec.T, p => { if (win) win.webContents.send('export-progress', p); }, k => { job = k; });
    job = null;
    if (res.canceled) { await fsp.rm(out, { force: true }); return { canceled: true }; }
    if (!res.ok) return { error: res.log.slice(-1500) };
    const st = await fsp.stat(out);
    allowed.add(out);
    return { path: out, size: st.size };
  } finally {
    job = null;
    fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
});
ipcMain.on('export-cancel', () => { if (job) job.kill(); });

/* ---------- vòng đời app ---------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
const xvpArg = argv => argv.find(a => a.toLowerCase().endsWith('.' + EXT) && fs.existsSync(a));
app.on('second-instance', (e, argv) => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  const p = xvpArg(argv); if (p) send('openPath', p);
});
app.on('open-file', (e, p) => { e.preventDefault(); if (win) send('openPath', p); else pendingOpen = p; });
pendingOpen = xvpArg(process.argv) || null;

app.whenReady().then(async () => {
  handleProtocol();
  buildMenu((await readState()).recent || []);
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
