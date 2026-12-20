'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orb', {
  send(cmd) {
    ipcRenderer.send('engine:send', cmd);
  },

  onMessage(cb) {
    const listener = (_event, msg) => cb(msg);
    ipcRenderer.on('engine:message', listener);
    return () => ipcRenderer.removeListener('engine:message', listener);
  },

  onEngineError(cb) {
    const listener = (_event, info) => cb(info);
    ipcRenderer.on('engine:error', listener);
    return () => ipcRenderer.removeListener('engine:error', listener);
  },

  onEngineReady(cb) {
    const listener = (_event, info) => cb(info);
    ipcRenderer.on('engine:ready', listener);
    return () => ipcRenderer.removeListener('engine:ready', listener);
  },

  checkEngine() {
    return ipcRenderer.invoke('engine:status');
  },

  isPackaged() {
    return ipcRenderer.invoke('app:is-packaged');
  },

  getAudioOverrides() {
    return ipcRenderer.invoke('audio:overrides');
  },

  markReady() {
    ipcRenderer.send('app:ready');
  },

  restart() {
    ipcRenderer.send('engine:restart');
  },

  exitApp() {
    ipcRenderer.send('app:exit');
  },
});
