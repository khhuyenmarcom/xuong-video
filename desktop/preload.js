'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('xv', {
  platform: process.platform,
  pathOf: f => { try { return webUtils.getPathForFile(f) || ''; } catch { return ''; } },
  register: p => ipcRenderer.invoke('media-register', p),
  pickMedia: () => ipcRenderer.invoke('pick-media'),
  saveFile: (name, data) => ipcRenderer.invoke('save-file', name, data),
  reveal: p => ipcRenderer.invoke('reveal', p),
  saveFrame: (name, data) => ipcRenderer.invoke('save-frame', name, data),
  projSave: (json, mode) => ipcRenderer.invoke('proj-save', json, mode),
  projOpen: p => ipcRenderer.invoke('proj-open', p),
  projLast: () => ipcRenderer.invoke('proj-last'),
  projNew: () => ipcRenderer.invoke('proj-new'),
  exportRun: (spec, pngs) => ipcRenderer.invoke('export-run', spec, pngs),
  exportCancel: () => ipcRenderer.send('export-cancel'),
  onExportProgress: cb => { ipcRenderer.removeAllListeners('export-progress'); ipcRenderer.on('export-progress', (e, p) => cb(p)); },
  onMenu: cb => { ipcRenderer.removeAllListeners('menu'); ipcRenderer.on('menu', (e, a, arg) => cb(a, arg)); }
});
