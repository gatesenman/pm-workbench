const { app, BrowserWindow, ipcMain, Menu, dialog, safeStorage, Tray, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
// 便携版：数据保存在 exe 同目录的 PMWorkbench-data（可写时），否则回退到系统 userData
const portableDir = process.env.PMW_DATA_DIR || (process.env.PORTABLE_EXECUTABLE_DIR && path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'PMWorkbench-data'));
if (portableDir) { try { fs.mkdirSync(portableDir, { recursive: true }); fs.accessSync(portableDir, fs.constants.W_OK); app.setPath('userData', portableDir); } catch (e) { console.warn('portable data dir not writable, using default', e.message); } }
// Windows 任务栏分组 / 跳转列表使用固定 AppUserModelId，避免显示默认 Electron 图标
if (process.platform === 'win32') app.setAppUserModelId('com.grokbot.pmworkbench');
function resolveAppIcon() {
  const candidates = [
    path.join(__dirname, 'assets', 'icon.ico'),
    path.join(__dirname, 'assets', 'icon.png'),
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return undefined;
}
let win, tray;
function create() {
  const iconPath = resolveAppIcon();
  const winOpts = {
    width: 1440, height: 900, minWidth: 1100, minHeight: 680, frame: false, title: 'PM 专属工作台',
    backgroundColor: process.platform === 'win32' ? '#00000000' : '#0b0c0f',
    ...(process.platform === 'win32' ? { backgroundMaterial: 'mica' } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true },
  };
  if (iconPath) winOpts.icon = iconPath;
  win = new BrowserWindow(winOpts);
  Menu.setApplicationMenu(null);
  if (process.env.VITE_DEV_URL) win.loadURL(process.env.VITE_DEV_URL); else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  // 托盘 / 运行时图标（与安装包图标同源）
  try {
    const traySrc = path.join(__dirname, 'assets', 'icon.png');
    if (fs.existsSync(traySrc) && !tray) {
      const img = nativeImage.createFromPath(traySrc);
      if (!img.isEmpty()) {
        tray = new Tray(img.resize({ width: 16, height: 16 }));
        tray.setToolTip('PM 专属工作台');
        tray.on('click', () => { if (win) { win.isVisible() ? win.focus() : win.show(); } });
      }
    }
  } catch (e) { /* tray optional */ }
}
async function pickSave(name) {
  if (process.env.PMW_EXPORT_DIR) return path.join(process.env.PMW_EXPORT_DIR, name);
  const r = await dialog.showSaveDialog(win, { defaultPath: name }); return r.canceled ? null : r.filePath;
}
ipcMain.on('win', (_e, a) => { if (!win) return; if (a === 'min') win.minimize(); else if (a === 'max') win.isMaximized() ? win.unmaximize() : win.maximize(); else if (a === 'close') win.close(); });
ipcMain.handle('saveFile', async (_e, name, content) => { const f = await pickSave(name); if (f) fs.writeFileSync(f, content, 'utf8'); return f; });
ipcMain.handle('printPdf', async (_e, name, html) => {
  const f = await pickSave(name); if (!f) return null;
  const w = new BrowserWindow({ show: false }); const tmp = path.join(app.getPath('temp'), 'pmw-report.html'); fs.writeFileSync(tmp, html, 'utf8');
  await w.loadFile(tmp); const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { marginType: 'default' } }); w.destroy();
  fs.writeFileSync(f, pdf); return f;
});
ipcMain.handle('dataDir', () => app.getPath('userData'));
// ---------- LLM 代理：密钥加密保存在主进程，渲染进程不持有明文 ----------
const keyFile = () => path.join(app.getPath('userData'), 'llm-key.bin');
const crypto = require('crypto');
// 系统密钥环不可用（如无桌面会话的 Linux）时，退化为基于本机信息派生密钥的 AES-256-GCM 混淆存储（防止明文泄露，但不等同于系统级加密）
const fbKey = () => crypto.createHash('sha256').update(['pmw', require('os').hostname(), require('os').userInfo().username, app.getPath('userData')].join('|')).digest();
function readKey() { try { const b = fs.readFileSync(keyFile()); if (b[0] === 0x45) return safeStorage.decryptString(b.subarray(1));
  if (b[0] === 0x4f) { const iv = b.subarray(1, 13), tag = b.subarray(13, 29), d = crypto.createDecipheriv('aes-256-gcm', fbKey(), iv); d.setAuthTag(tag); return Buffer.concat([d.update(b.subarray(29)), d.final()]).toString('utf8'); } return ''; } catch { return ''; } }
ipcMain.handle('key:set', (_e, key) => {
  try { const enc = safeStorage.isEncryptionAvailable(); let body; if (enc) body = Buffer.concat([Buffer.from([0x45]), safeStorage.encryptString(key)]);
    else { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', fbKey(), iv); const ct = Buffer.concat([c.update(key, 'utf8'), c.final()]); body = Buffer.concat([Buffer.from([0x4f]), iv, c.getAuthTag(), ct]); }
    fs.mkdirSync(path.dirname(keyFile()), { recursive: true }); fs.writeFileSync(keyFile(), body, { mode: 0o600 }); return { ok: true, encrypted: enc, hint: key.slice(0, 3) + '…' + key.slice(-4) }; } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('key:clear', () => { try { fs.unlinkSync(keyFile()); } catch {} return true; });
const inflight = new Map();
function parseSSE(buf, onEvent) { const parts = buf.split(/\r?\n\r?\n/); const rest = parts.pop(); for (const p of parts) for (const line of p.split(/\r?\n/)) { if (!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue; try { onEvent(JSON.parse(d)); } catch {} } return rest; }
ipcMain.handle('llm:start', async (e, id, req) => {
  const key = req.apiKey || readKey(); if (!key) return { error: '未配置 API Key', retryable: false };
  const ctl = new AbortController(); inflight.set(id, ctl); const idleMs = req.idleMs || 90000; let timer = setTimeout(() => ctl.abort(), idleMs); const bump = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), idleMs); }; const hard = setTimeout(() => ctl.abort(), req.timeoutMs || 300000);
  try {
    const res = await fetch(req.baseUrl.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(req.body) });
    if (!res.ok) { const t = await res.text().catch(() => ''); return { error: `HTTP ${res.status} ${t.slice(0, 160)}`, retryable: res.status === 429 || res.status >= 500 }; }
    if (!(res.headers.get('content-type') || '').includes('event-stream')) { const j = await res.json(); const text = j.choices?.[0]?.message?.content || ''; e.sender.send('llm:delta', { id, d: text }); return { text, usage: j.usage || null }; }
    const dec = new TextDecoder(); let buf = '', text = '', usage = null;
    for await (const chunk of res.body) { bump(); buf = parseSSE(buf + dec.decode(chunk, { stream: true }), (ev) => { const d = ev.choices?.[0]?.delta?.content; if (d) { text += d; if (!e.sender.isDestroyed()) e.sender.send('llm:delta', { id, d }); } if (ev.usage) usage = ev.usage; }); }
    return { text, usage };
  } catch (err) { return { error: ctl.signal.aborted ? (inflight.get(id)?.cancelled ? '已取消' : `请求超时（${Math.round(idleMs / 1000)} 秒无数据）`) : '网络错误：' + err.message, retryable: !inflight.get(id)?.cancelled }; }
  finally { clearTimeout(timer); clearTimeout(hard); inflight.delete(id); }
});
ipcMain.on('llm:cancel', (_e, id) => { const c = inflight.get(id); if (c) { c.cancelled = true; c.abort(); } });
ipcMain.handle('llm:test', async (_e, req) => {
  const key = req.apiKey || readKey(); if (!key) return { ok: false, error: '未配置 API Key' }; const t0 = Date.now();
  try { const r = await fetch(req.baseUrl.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model: req.model, messages: [{ role: 'user', content: '只回复：OK' }], max_tokens: 5 }), signal: AbortSignal.timeout(60000) });
    if (!r.ok) return { ok: false, error: 'HTTP ' + r.status }; await r.json(); return { ok: true, ms: Date.now() - t0 }; } catch (e) { return { ok: false, error: e.message }; }
});
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());

/* gatesenman: version-check + online-update + copyright */
try {
  const __gsu = require("./gatesenmanUpdateBridge.cjs");
  const __electron = require('electron');
  const __pkg = require("../package.json");
  __gsu.registerGatesenmanUpdates({
    app: __electron.app,
    Menu: __electron.Menu,
    dialog: __electron.dialog,
    shell: __electron.shell,
    ipcMain: __electron.ipcMain,
    owner: 'gatesenman',
    repo: "pm-workbench",
    productName: __pkg.productName || __pkg.name || "pm-workbench",
  });
} catch (e) {
  console.warn('[gatesenman-update] bridge failed', e);
}

