const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, execSync } = require('child_process');

let win;

const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');

const DEFAULT_PROFILE = {
  fpsUnlimited: true,
  fpsCap: 240,
  frameBuffer: 1,
  api: 'vulkan',
  msaa: 0,
  quality: 0,
  lighting: 'voxel',
  postFxOff: true,
  graySky: false,
  gpuCulling: true,
  noTelemetry: true
};

const defaults = {
  theme: 'midnight',
  accent: '#ff4d6a',
  activeProfile: 'Максимум FPS',
  profiles: {
    'Максимум FPS': Object.assign({}, DEFAULT_PROFILE),
    'Баланс': Object.assign({}, DEFAULT_PROFILE, { fpsUnlimited: true, fpsCap: 240, msaa: 2, postFxOff: false, graySky: false, lighting: 'auto' }),
    'Красота': Object.assign({}, DEFAULT_PROFILE, { fpsUnlimited: false, fpsCap: 144, msaa: 4, lighting: 'future', postFxOff: false, graySky: false })
  },
  customFlags: {}
};

function loadSettings() {
  try {
    const s = Object.assign({}, defaults, JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')));
    if (!s.profiles || !Object.keys(s.profiles).length) s.profiles = defaults.profiles;
    return s;
  } catch (e) { return JSON.parse(JSON.stringify(defaults)); }
}
function saveSettings(s) {
  fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(s, null, 2));
}

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }
function log(msg) { send('log', String(msg)); }

function findRoblox() {
  const root = path.join(process.env.LOCALAPPDATA || '', 'Roblox', 'Versions');
  try {
    const dirs = fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'Player.exe')));
    dirs.sort((a, b) => fs.statSync(path.join(root, b)).mtimeMs - fs.statSync(path.join(root, a)).mtimeMs);
    return dirs.length ? path.join(root, dirs[0]) : null;
  } catch (e) { return null; }
}

function buildFlags(cfg, custom) {
  const f = {};
  if (cfg.fpsUnlimited) f.DFIntTaskSchedulerTargetFps = '9999';
  else f.DFIntTaskSchedulerTargetFps = String(Math.max(30, Math.min(1000, cfg.fpsCap || 240)));
  f.DFIntMaxFrameBufferSize = String(Math.max(1, Math.min(4, cfg.frameBuffer || 1)));
  if (cfg.api === 'vulkan') { f.FFlagDebugGraphicsPreferVulkan = 'True'; f.FFlagDebugGraphicsDisableDirect3D11 = 'True'; }
  else if (cfg.api === 'd3d11') f.FFlagDebugGraphicsPreferD3D11 = 'True';
  else if (cfg.api === 'd3d10') f.FFlagDebugGraphicsPreferD3D11FLipping = 'True';
  else if (cfg.api === 'opengl') f.FFlagDebugGraphicsPreferOpenGL = 'True';
  if (cfg.lighting === 'voxel') f.DFFlagDebugRenderForceTechnologyVoxel = 'True';
  if (cfg.postFxOff) f.FFlagDisablePostFx = 'True';
  if (cfg.graySky) f.FFlagDebugSkyGray = 'True';
  if (cfg.msaa) f.FIntDebugForceMSAASamples = String(cfg.msaa);
  if (cfg.quality) f.DFIntDebugFRMQualityLevelOverride = String(cfg.quality);
  if (cfg.gpuCulling) f.FFlagFastGPULightCulling = 'True';
  if (cfg.noTelemetry) {
    f.FFlagDebugDisableTelemetryEphemeralCounter = 'True';
    f.FFlagDebugDisableTelemetryEphemeralStat = 'True';
    f.FFlagDebugDisableTelemetryEventIngest = 'True';
    f.FFlagDebugDisableTelemetryPoint = 'True';
    f.FFlagDebugDisableTelemetryV2Counter = 'True';
    f.FFlagDebugDisableTelemetryV2Event = 'True';
    f.DFIntCrashUploadToBackstreetPercentage = '0';
  }
  for (const k of Object.keys(custom || {})) f[k] = String(custom[k]);
  return f;
}

function writeFlags(dir, flags) {
  const cs = path.join(dir, 'ClientSettings');
  fs.mkdirSync(cs, { recursive: true });
  const file = path.join(cs, 'ClientAppSettings.json');
  const backup = path.join(cs, 'ClientAppSettings.backup.json');
  if (!fs.existsSync(backup) && fs.existsSync(file)) {
    try { fs.copyFileSync(file, backup); log('Создан резервный файл настроек Roblox'); } catch (e) {}
  }
  fs.writeFileSync(file, JSON.stringify(flags, null, 2));
  log('Записано флагов: ' + Object.keys(flags).length);
}

function gpuName() {
  try {
    const out = execSync('wmic path win32_VideoController get name', { timeout: 5000 }).toString();
    const lines = out.split(/\r?\n/).map(s => s.trim()).filter(s => s && s !== 'Name');
    return lines.join(' + ') || 'не определена';
  } catch (e) { return 'не определена'; }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 750, minWidth: 960, minHeight: 640,
    frame: false, backgroundColor: '#0d0f16',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

ipcMain.on('window-control', (e, a) => {
  if (!win) return;
  if (a === 'minimize') win.minimize();
  else if (a === 'maximize') win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (a === 'close') win.close();
});

ipcMain.handle('get-settings', () => loadSettings());
ipcMain.handle('save-settings', (e, s) => { saveSettings(s); return s; });

ipcMain.handle('detect-roblox', () => {
  const dir = findRoblox();
  return dir ? { found: true, path: dir } : { found: false, path: '' };
});

ipcMain.handle('launch-game', (e, profileName) => {
  const s = loadSettings();
  const dir = findRoblox();
  if (!dir) { log('Roblox не найден! Сначала установи Roblox с официального сайта.'); return { ok: false, error: 'not-found' }; }
  const cfg = (s.profiles && s.profiles[profileName]) ? s.profiles[profileName] : DEFAULT_PROFILE;
  const flags = buildFlags(cfg, s.customFlags);
  try {
    writeFlags(dir, flags);
  } catch (err) {
    log('Ошибка записи настроек: ' + err.message);
    return { ok: false, error: 'write' };
  }
  const exe = path.join(dir, 'Player.exe');
  log('Запуск Roblox: ' + dir);
  try {
    const child = require('child_process').spawn(exe, [], { detached: true, stdio: 'ignore', cwd: dir });
    child.unref();
  } catch (err) {
    log('Не удалось запустить: ' + err.message);
    return { ok: false, error: 'spawn' };
  }
  return { ok: true };
});

ipcMain.handle('restore-flags', () => {
  const dir = findRoblox();
  if (!dir) return { ok: false };
  const file = path.join(dir, 'ClientSettings', 'ClientAppSettings.json');
  const backup = path.join(dir, 'ClientSettings', 'ClientAppSettings.backup.json');
  try {
    if (fs.existsSync(backup)) { fs.copyFileSync(backup, file); log('Настройки Roblox восстановлены из резервной копии'); }
    else if (fs.existsSync(file)) { fs.rmSync(file); log('Файл настроек удалён — Roblox вернётся к стандартным значениям'); }
    return { ok: true };
  } catch (e) { return { ok: false }; }
});

ipcMain.handle('sys-info', () => {
  return {
    gpu: gpuName(),
    cpu: os.cpus()[0] && os.cpus()[0].model || 'не определён',
    ram: Math.round(os.totalmem() / (1024 * 1024 * 1024)),
    osName: os.release(),
    user: os.userInfo().username
  };
});
