let settings = null;
let roblox = null;
let sysInfo = null;

const $ = id => document.getElementById(id);

function applyTheme() {
  document.documentElement.style.setProperty('--accent', settings.accent);
  document.body.className = 'theme-' + settings.theme;
}

function curProfile() {
  return settings.profiles[settings.activeProfile] || Object.values(settings.profiles)[0];
}

function refreshHome() {
  const c = curProfile();
  $('curProfile').textContent = settings.activeProfile;
  $('curFps').textContent = c.fpsUnlimited ? '∞ (без лимита)' : c.fpsCap;
  $('curApi').textContent = c.api === 'auto' ? 'Авто' : c.api.toUpperCase();
  $('curLight').textContent = c.lighting === 'auto' ? 'Авто' : (c.lighting === 'voxel' ? 'Voxel' : 'Future');
}

function fillProfileForm(c) {
  $('fpsCap').value = c.fpsCap;
  $('fpsCapLabel').textContent = c.fpsCap;
  $('fpsUnlimited').checked = !!c.fpsUnlimited;
  $('frameBuffer').value = c.frameBuffer;
  $('frameBufferLabel').textContent = c.frameBuffer;
  $('api').value = c.api;
  $('msaa').value = c.msaa;
  $('quality').value = c.quality;
  $('qualityLabel').textContent = c.quality ? c.quality : 'Авто';
  $('lighting').value = c.lighting;
  $('postFxOff').checked = !!c.postFxOff;
  $('graySky').checked = !!c.graySky;
  $('gpuCulling').checked = !!c.gpuCulling;
  $('noTelemetry').checked = !!c.noTelemetry;
}

function readProfileForm() {
  return {
    fpsUnlimited: $('fpsUnlimited').checked,
    fpsCap: parseInt($('fpsCap').value) || 240,
    frameBuffer: parseInt($('frameBuffer').value) || 1,
    api: $('api').value,
    msaa: parseInt($('msaa').value) || 0,
    quality: parseInt($('quality').value) || 0,
    lighting: $('lighting').value,
    postFxOff: $('postFxOff').checked,
    graySky: $('graySky').checked,
    gpuCulling: $('gpuCulling').checked,
    noTelemetry: $('noTelemetry').checked
  };
}

async function saveAll() {
  settings.profiles[settings.activeProfile] = readProfileForm();
  settings.theme = $('theme').value;
  settings = await window.api.saveSettings(settings);
}

function fillProfileSelect() {
  const sel = $('profileSel');
  sel.innerHTML = '';
  Object.keys(settings.profiles).forEach(name => {
    const o = document.createElement('option');
    o.textContent = name;
    if (name === settings.activeProfile) o.selected = true;
    sel.appendChild(o);
  });
}

function renderFlags() {
  const wrap = $('flagList');
  wrap.innerHTML = '';
  const keys = Object.keys(settings.customFlags || {});
  if (!keys.length) { wrap.innerHTML = '<p class="hint">Пока пусто — и это норма.</p>'; return; }
  keys.forEach(k => {
    const row = document.createElement('div');
    row.className = 'flag-item';
    row.innerHTML = '<code>' + k + '</code><span> = ' + settings.customFlags[k] + '</span>';
    const btn = document.createElement('button');
    btn.textContent = '✕';
    btn.className = 'flag-del';
    btn.onclick = async () => { delete settings.customFlags[k]; settings = await window.api.saveSettings(settings); renderFlags(); };
    row.appendChild(btn);
    wrap.appendChild(row);
  });
}

const ACCENTS = ['#ff4d6a', '#7c4dff', '#4d9dff', '#4dff9e', '#ffd24d', '#4dd2ff', '#ff8a4d'];
function renderSwatches() {
  const wrap = $('swatches');
  wrap.innerHTML = '';
  ACCENTS.forEach(c => {
    const d = document.createElement('div');
    d.className = 'swatch' + (c === settings.accent ? ' active' : '');
    d.style.background = c;
    d.onclick = () => { settings.accent = c; applyTheme(); renderSwatches(); };
    wrap.appendChild(d);
  });
}

function renderLog(lines) {
  $('logBox').textContent = (logBuffer || []).join('\n');
}
let logBuffer = [];

function initNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
      $('page-' + btn.dataset.page).classList.remove('hidden');
    };
  });
}

async function main() {
  settings = await window.api.getSettings();
  applyTheme();
  fillProfileForm(curProfile());
  fillProfileSelect();
  renderFlags();
  renderSwatches();
  $('theme').value = settings.theme;
  refreshHome();
  initNav();

  roblox = await window.api.detectRoblox();
  const chip = $('rbxStatus');
  if (roblox.found) { chip.textContent = '✔ Roblox найден'; chip.classList.add('ok'); }
  else { chip.textContent = '✕ Roblox не найден'; chip.classList.add('bad'); }

  sysInfo = await window.api.sysInfo();

  window.api.onLog(msg => {
    logBuffer.push('[' + new Date().toLocaleTimeString() + '] ' + msg);
    if (logBuffer.length > 300) logBuffer.shift();
    renderLog();
  });

  document.querySelectorAll('.preset-card').forEach(card => {
    card.onclick = async () => {
      settings.activeProfile = card.dataset.preset;
      settings = await window.api.saveSettings(settings);
      fillProfileForm(curProfile());
      fillProfileSelect();
      refreshHome();
    };
  });

  $('launchBtn').onclick = async () => {
    await saveAll();
    const btn = $('launchBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Запуск…';
    const res = await window.api.launch(settings.activeProfile);
    btn.disabled = false;
    btn.innerHTML = '🚀 &nbsp;ЗАПУСТИТЬ ROBLOX';
    if (!res.ok && res.error === 'not-found') alert('Roblox не найден. Установи Roblox с официального сайта и запусти игру один раз, потом попробуй снова.');
    refreshHome();
  };

  $('fpsCap').oninput = e => $('fpsCapLabel').textContent = e.target.value;
  $('frameBuffer').oninput = e => $('frameBufferLabel').textContent = e.target.value;
  $('quality').oninput = e => $('qualityLabel').textContent = e.target.value === '0' ? 'Авто' : e.target.value;

  $('applyProfile').onclick = async () => {
    settings.activeProfile = $('profileSel').value;
    settings = await window.api.saveSettings(settings);
    fillProfileForm(curProfile());
    refreshHome();
  };

  $('saveAsProfile').onclick = async () => {
    const name = $('newProfileName').value.trim();
    if (!name) return;
    if (settings.profiles[name]) { alert('Такой профиль уже есть'); return; }
    settings.profiles[name] = readProfileForm();
    settings.activeProfile = name;
    settings = await window.api.saveSettings(settings);
    $('newProfileName').value = '';
    fillProfileSelect();
    refreshHome();
  };

  $('delProfile').onclick = async () => {
    const name = $('profileSel').value;
    if (Object.keys(settings.profiles).length <= 1) { alert('Нельзя удалить последний профиль'); return; }
    delete settings.profiles[name];
    if (settings.activeProfile === name) settings.activeProfile = Object.keys(settings.profiles)[0];
    settings = await window.api.saveSettings(settings);
    fillProfileForm(curProfile());
    fillProfileSelect();
    refreshHome();
  };

  $('addFlag').onclick = async () => {
    const name = $('flagName').value.trim();
    const value = $('flagValue').value.trim();
    if (!name || !value) return;
    settings.customFlags = settings.customFlags || {};
    settings.customFlags[name] = value;
    settings = await window.api.saveSettings(settings);
    $('flagName').value = '';
    $('flagValue').value = '';
    renderFlags();
  };

  $('restoreBtn').onclick = async () => { await window.api.restoreFlags(); };
  $('clearLog').onclick = () => { logBuffer = []; renderLog(); };
  $('saveAppearance').onclick = saveAll;
}

window.addEventListener('DOMContentLoaded', main);

document.getElementById('w-min').onclick = () => window.api.winCtrl('minimize');
document.getElementById('w-max').onclick = () => window.api.winCtrl('maximize');
document.getElementById('w-close').onclick = () => window.api.winCtrl('close');
