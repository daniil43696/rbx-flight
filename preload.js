const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (s) => ipcRenderer.invoke('save-settings', s),
  detectRoblox: () => ipcRenderer.invoke('detect-roblox'),
  launch: (p) => ipcRenderer.invoke('launch-game', p),
  restoreFlags: () => ipcRenderer.invoke('restore-flags'),
  sysInfo: () => ipcRenderer.invoke('sys-info'),
  winCtrl: (a) => ipcRenderer.send('window-control', a),
  onLog: (cb) => ipcRenderer.on('log', (e, data) => cb(data))
});
