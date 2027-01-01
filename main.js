// Desktop shell for NUD Viewer: window, file access and saving. The viewer itself is in src/.
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell } = require('electron');
const fs = require('fs'), path = require('path');

// WebGL falls back to software drawing when the graphics driver is missing or blocked. The page only loads its own files.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

// Startup problems are written to a log and shown, never swallowed.
const logFile = () => path.join(app.getPath('userData'), 'log.txt');
function log(...a) { try { fs.mkdirSync(path.dirname(logFile()), { recursive: true }); fs.appendFileSync(logFile(), new Date().toISOString() + ' ' + a.map(x => x && x.stack || (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ') + '\n'); } catch { /* nothing else to do */ } }
let failed = false, switching = false;
function fail(what, detail) {
  log(what, detail);
  if (failed || switching) return; failed = true;
  dialog.showErrorBox('NUD Viewer could not start', `${what}\n\n${detail && detail.message || detail || ''}\n\nDetails are in:\n${logFile()}`);
  app.exit(1);
}
process.on('uncaughtException', e => fail('Something went wrong inside the app.', e));
process.on('unhandledRejection', e => log('unhandled rejection', e));

const SRC = path.join(__dirname, 'src');
const EXT = new Set(['.nud', '.nut', '.vbn', '.xmb', '.omo', '.mta', '.lvd', '.bin', '.mdl0', '.brres', '.pac', '.tex0', '.ptcl', '.efc', '.nus3bank', '.scn0']);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
let win = null, lastDir = null;

// The page is served from app://viewer/ so it can fetch its own files without a web server.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// A model from a stage dump (<stage>/model/<name>/model.nud) is lit by files elsewhere in that stage. Only those are read: the light settings, the light animations and the reflection cube map.
function stageLight(paths) {
  const nud = paths.find(p => /\.nud$/i.test(p)); if (!nud) return [];
  let d = path.dirname(nud); for (let i = 0; i < 4 && path.basename(d).toLowerCase() !== 'model'; i++) d = path.dirname(d); if (path.basename(d).toLowerCase() !== 'model') return [];
  const out = [], have = new Set(paths.map(p => path.resolve(p).toLowerCase())), root = path.dirname(d);
  for (const [sub, re] of [['render', /^((light_set|render)_param(_\d+)?\.bin|refl?ection_cubemap\.nut)$/i], ['animation', /^light(cam\w*)?\.bin$/i], ['param', /^light2?\.bin$/i]]) try { for (const f of fs.readdirSync(path.join(root, sub)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) { const p = path.join(root, sub, f); if (re.test(f) && !have.has(p.toLowerCase()) && fs.statSync(p).isFile()) out.push({ name: f, data: fs.readFileSync(p), stage: true }); } } catch { /* this stage has no such folder */ }
  return out;
}
// Paths given on the command line, by "Open with", or by dropping files on the .exe.
function filesFrom(args, cwd) {
  const list = args.filter(a => a && !a.startsWith('-')).map(a => path.resolve(cwd, a)).filter(p => (EXT.has(path.extname(p).toLowerCase()) || /^packed$/i.test(path.basename(p))) && fs.existsSync(p) && fs.statSync(p).isFile());
  if (list.length === 1 && /\.nud$/i.test(list[0])) { // a lone model: bring the textures, bones and settings that sit beside it
    const dir = path.dirname(list[0]);
    for (const f of fs.readdirSync(dir)) if (/^model\.(nut|vbn|xmb|mta)$/i.test(f)) list.push(path.join(dir, f));
  }
  return [...list.map(p => ({ name: path.basename(p), folder: path.basename(path.dirname(p)), data: fs.readFileSync(p) })), ...stageLight(list)];
}
const argFiles = (argv, cwd) => filesFrom(argv.slice(app.isPackaged ? 1 : 2), cwd);

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 420, minHeight: 480, backgroundColor: '#9ec9dc', title: 'NUD Viewer',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  let loaded = false; const t0 = Date.now(), quit = new AbortController(), done = what => { log(what, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); if (!loaded) { loaded = true; quit.abort(); } }, page = win.webContents;
  page.on('did-finish-load', () => done('page loaded')); page.on('dom-ready', () => log('page ready', ((Date.now() - t0) / 1000).toFixed(1) + ' s')); page.on('unresponsive', () => log('page is busy')); page.on('responsive', () => log('page answers again'));
  ipcMain.removeAllListeners('step'); ipcMain.on('step', (_e, t) => { const s = String(t).slice(0, 200); if (/^running/.test(s)) done('page ' + s); else log('page ' + s); });
  win.webContents.on('did-fail-load', (_e, code, text, url, main) => { if (main && code !== -3) fail('The viewer page did not load.', `${text} (${code}) ${url}`); });
  win.webContents.on('preload-error', (_e, p, err) => fail('The viewer could not connect to Windows.', err));
  win.webContents.on('console-message', (...a) => { const m = a[0] && a[0].message !== undefined ? a[0] : { level: a[1], message: a[2] }; if (m.level === 'error' || m.level === 3) log('page error', m.message); });
  win.webContents.on('render-process-gone', async (_e, d) => {
    log('page process ended', d); if (d.reason === 'clean-exit') return;
    const noBox = d.reason === 'launch-failed' && !app.commandLine.hasSwitch('no-sandbox');
    const r = await dialog.showMessageBox({ type: 'error', title: 'NUD Viewer', message: 'The 3D view stopped working.', detail: `Reason: ${d.reason} (${d.exitCode})\n${noBox ? 'Windows blocked the protected process the view runs in. You can start without that protection; the app only reads files you pick.\n' : ''}Details are in ${logFile()}`, buttons: [noBox ? 'Start without protection' : 'Restart', 'Close'], defaultId: 0, cancelId: 1 });
    if (r.response === 0) app.relaunch({ execPath: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: process.argv.slice(1).concat(noBox ? ['--no-sandbox'] : []) }); app.exit(0);
  });
  // A slow start is not an error: a first start, a virus scan or a slow graphics driver can take minutes. Ask, never close by itself, and take the question away once the page answers.
  setTimeout(async () => { if (loaded || !win || switching) return; log('still starting after 60 s');
    const r = await dialog.showMessageBox({ type: 'info', title: 'NUD Viewer', message: 'NUD Viewer is still starting.', detail: `This can take a few minutes on the first start, while Windows checks the new file or while the graphics driver is slow. This message goes away when the viewer is ready.${soft ? '' : '\n\nIf it never gets ready, start with software drawing. It is slower, but does not need the graphics driver.'}`, buttons: soft ? ['Keep waiting', 'Close NUD Viewer'] : ['Keep waiting', 'Use software drawing', 'Close NUD Viewer'], defaultId: 0, cancelId: 0, noLink: true, signal: quit.signal });
    if (loaded || r.response === 0) return; if (!soft && r.response === 1) useSoftware('chosen while starting'); else { log('closed while starting'); app.exit(0); } }, 60000);
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadURL('app://viewer/index.html').catch(e => log('loadURL', e));
}

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '&File', submenu: [
      { label: 'Open files…', accelerator: 'CmdOrCtrl+O', click: () => win && win.webContents.send('command', 'open') },
      { label: 'Open folder…', click: () => win && win.webContents.send('command', 'folder') },
      { label: 'Open stage…', accelerator: 'CmdOrCtrl+Shift+O', click: () => win && win.webContents.send('command', 'stage') },
      { label: 'Open the sample stage', click: () => win && win.webContents.send('command', 'sample') },
      { label: 'Clear all models', accelerator: 'CmdOrCtrl+Shift+X', click: () => win && win.webContents.send('command', 'clear') },
      { label: 'Import objects…', accelerator: 'CmdOrCtrl+I', click: () => win && win.webContents.send('command', 'objects') },
      { type: 'separator' },
      { label: 'Repair models saved by BrawlBox…', click: () => win && win.webContents.send('command', 'repair') },
      { label: 'Fix flickering on a real Wii…', click: () => win && win.webContents.send('command', 'flicker') },
      { label: 'Fix animations for the game…', click: () => win && win.webContents.send('command', 'keys') },
      { label: 'Pack a stage folder…', click: () => win && win.webContents.send('command', 'pack') },
      { label: 'Export…', accelerator: 'CmdOrCtrl+E', click: () => win && win.webContents.send('command', 'export') },
      { type: 'separator' }, { role: 'quit' }] },
    { label: '&View', submenu: [{ label: 'Edit mesh', accelerator: 'CmdOrCtrl+M', click: () => win && win.webContents.send('command', 'edit') }, { label: 'UV editor', accelerator: 'CmdOrCtrl+U', click: () => win && win.webContents.send('command', 'uv') }, { type: 'separator' }, ...(soft ? [{ label: 'Try the graphics card again', click: () => { app.relaunch({ execPath: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: process.argv.slice(1).filter(a => a !== '--' + SOFT).concat('--gpu') }); app.exit(0); } }, { type: 'separator' }] : []), { role: 'togglefullscreen' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'toggleDevTools' }] }
  ]));
}

// Only plain relative names may be written, so an export can never leave its own folder.
function safeRel(name) {
  const parts = String(name).split('/');
  if (!parts.length || parts.some(p => !p || p === '.' || p === '..' || /[<>:"\\|?*\x00-\x1f]/.test(p))) throw new Error('Bad file name in export: ' + name);
  return path.join(...parts);
}

ipcMain.handle('startup-files', () => argFiles(process.argv, process.cwd()));
// Objects from another .nud: its textures and bones lie beside it under the same name.
ipcMain.handle('beside', (_e, paths) => { const out = []; for (const p of (Array.isArray(paths) ? paths : []).filter(p => typeof p === 'string' && path.isAbsolute(p) && /\.nud$/i.test(p))) for (const x of ['.nut', '.vbn', '.xmb']) { const f = p.replace(/\.nud$/i, x); try { if (fs.statSync(f).isFile()) out.push({ name: path.basename(f), folder: path.basename(path.dirname(f)), data: fs.readFileSync(f) }); } catch { /* not there */ } } return out; });
ipcMain.handle('stage-light', (_e, paths) => stageLight((Array.isArray(paths) ? paths : []).filter(p => typeof p === 'string' && path.isAbsolute(p))));
ipcMain.handle('export', async (_e, { folder, files }) => {
  const name = safeRel(folder), rel = files.map(f => [safeRel(f.name), f.data]);
  const pick = await dialog.showOpenDialog(win, { title: 'Choose where to save the export', buttonLabel: 'Save here', defaultPath: lastDir || app.getPath('documents'), properties: ['openDirectory', 'createDirectory'] });
  if (pick.canceled || !pick.filePaths[0]) return { canceled: true };
  lastDir = pick.filePaths[0];
  let out = path.join(lastDir, name); // never overwrite an earlier export
  for (let i = 2; fs.existsSync(out); i++) out = path.join(lastDir, `${name}_${i}`);
  for (const [r, data] of rel) {
    const p = path.join(out, r);
    await fs.promises.mkdir(path.dirname(p), { recursive: true });
    await fs.promises.writeFile(p, typeof data === 'string' ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  }
  shell.showItemInFolder(path.join(out, rel[0][0]));
  return { path: out };
});

// If the graphics driver fails, start again with software drawing. That choice is remembered until --gpu is passed.
const SOFT = 'software', softFlag = () => path.join(app.getPath('userData'), 'use-software-graphics');
let gpuFails = 0;
if (process.argv.includes('--gpu')) { try { fs.unlinkSync(softFlag()); } catch { /* was not set */ } }
const soft = process.argv.includes('--' + SOFT) || fs.existsSync(softFlag());
if (soft) { app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('in-process-gpu'); }
function useSoftware(why) {
  log('graphics failed', why); if (switching) return; switching = true;
  if (soft) { switching = false; return; } // already in software mode: the page shows its own message
  try { fs.writeFileSync(softFlag(), why); } catch (e) { log(e); }
  log('restarting with software graphics');
  app.relaunch({ execPath: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: process.argv.slice(1).filter(a => a !== '--gpu').concat('--' + SOFT) }); app.exit(0);
}
app.on('child-process-gone', (_e, d) => { log('helper process ended', d); if (d.type === 'GPU' && d.reason !== 'clean-exit' && d.reason !== 'killed' && ++gpuFails >= 2) useSoftware(d.reason + ' ' + d.exitCode); });
ipcMain.on('graphics-failed', () => useSoftware('the page lost its 3D context'));
log(`start ${app.getVersion()}, Electron ${process.versions.electron}, Windows ${require('os').release()}, ${process.arch}${soft ? ', software graphics' : ''}`);
// Every launch opens its own window. There is no single-copy lock, so a stuck copy can never stop a new one.
// Each copy keeps its browser files in its own temporary folder; folders left by closed copies are cleaned up.
const TMP = 'nud-viewer-session-';
try {
  for (const n of fs.readdirSync(app.getPath('temp'))) {
    if (!n.startsWith(TMP)) continue;
    try { process.kill(+n.slice(TMP.length), 0); } catch (e) { if (e.code === 'ESRCH') try { fs.rmSync(path.join(app.getPath('temp'), n), { recursive: true, force: true }); } catch { /* still in use */ } }
  }
  const dir = path.join(app.getPath('temp'), TMP + process.pid);
  fs.mkdirSync(dir, { recursive: true }); app.setPath('sessionData', dir);
} catch (e) { log('session folder', e); }
{
  app.whenReady().then(() => {
    protocol.handle('app', async req => {
      const p = path.normalize(path.join(SRC, decodeURIComponent(new URL(req.url).pathname)));
      if (!p.startsWith(SRC + path.sep)) return new Response('Not found', { status: 404 });
      try { return new Response(await fs.promises.readFile(p), { headers: { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' } }); }
      catch { return new Response('Not found', { status: 404 }); }
    });
    menu(); createWindow();
  }).catch(e => fail('The app could not start.', e));
  app.on('window-all-closed', () => app.quit());
}
