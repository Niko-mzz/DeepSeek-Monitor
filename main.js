const { app, ipcMain } = require('electron');
const { performance } = require('perf_hooks');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createMonitorWindow } = require('./window');
const { createAppTray } = require('./tray');
const api = require('./api');

let monitorWindow;
let appTray;
const appStartAt = performance.now();
const perfLogPath = path.join(os.tmpdir(), 'ai-api-monitor-startup.log');

function perfEnabled() {
  return !app.isPackaged || process.env.AI_MONITOR_PERF === '1';
}

function perfMark(label) {
  if (!perfEnabled()) return;
  const line = `[startup] ${label}: ${(performance.now() - appStartAt).toFixed(1)}ms`;
  console.log(line);
  if (process.env.AI_MONITOR_PERF === '1') {
    try { fs.appendFileSync(perfLogPath, `${new Date().toISOString()} ${line}\n`, 'utf8'); } catch { /* ignore perf log errors */ }
  }
}

global.__AI_MONITOR_PERF__ = { mark: perfMark, startedAt: appStartAt };
perfMark('main module loaded');

function registerApiIpcHandlers() {
  perfMark('register api ipc start');
  ipcMain.handle('api:getConfig', () => api.getApiConfig());
  ipcMain.handle('api:saveConfig', (_event, config) => api.saveConfig(config));
  ipcMain.handle('api:clearConfig', () => api.clearConfig());
  ipcMain.handle('api:getDashboardData', () => api.getDashboardData());
  ipcMain.handle('api:testConnection', () => api.testConnection());
  ipcMain.handle('api:getModels', () => api.getModels());
  ipcMain.handle('api:runTestCall', () => api.runTestCall());
  perfMark('register api ipc end');
}

const gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    perfMark('second-instance received');
    if (monitorWindow) monitorWindow.showPanel();
  });

  app.whenReady().then(() => {
    perfMark('app ready');
    registerApiIpcHandlers();
    perfMark('create window start');
    monitorWindow = createMonitorWindow();
    perfMark('create window end');
    perfMark('create tray start');
    appTray = createAppTray(monitorWindow);
    perfMark('create tray end');
    perfMark('initial show start');
    monitorWindow.showPanel();
    perfMark('initial show requested');
    app.on('activate', () => {
      if (monitorWindow) monitorWindow.showPanel();
    });
  });

  app.on('before-quit', () => {
    app.isQuitting = true;
  });

  app.on('window-all-closed', (event) => {
    event.preventDefault();
  });
}
