const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const {
  readWindowState,
  saveWindowState,
  readWindowConfig,
  saveWindowConfig,
  resetWindowConfig,
  normalizeWindowHeight,
  normalizeWindowBounds,
  getStartupEnabled,
  setStartupEnabled,
} = require('./config');

const WINDOW_WIDTH = 430;

function perfMark(label) {
  if (global.__AI_MONITOR_PERF__ && typeof global.__AI_MONITOR_PERF__.mark === 'function') {
    global.__AI_MONITOR_PERF__.mark(label);
  }
}

function getDefaultBounds() {
  perfMark('read window config start');
  const windowConfig = readWindowConfig();
  perfMark('read window config end');
  const windowHeight = windowConfig.windowHeight;
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const area = display.workArea;

  return {
    width: WINDOW_WIDTH,
    height: windowHeight,
    x: Math.round(area.x + area.width - WINDOW_WIDTH - 18),
    y: Math.round(area.y + area.height - windowHeight - 18),
  };
}

function normalizeBounds(state) {
  const fallback = getDefaultBounds();
  if (!state || typeof state.x !== 'number' || typeof state.y !== 'number') {
    return fallback;
  }

  const point = { x: state.x + 20, y: state.y + 20 };
  const display = screen.getDisplayNearestPoint(point);
  const area = display.workArea;
  const windowHeight = normalizeWindowHeight(state.height ?? readWindowConfig().windowHeight);
  const x = Math.min(Math.max(state.x, area.x), area.x + area.width - WINDOW_WIDTH);
  const y = Math.min(Math.max(state.y, area.y), area.y + area.height - windowHeight);

  return { width: WINDOW_WIDTH, height: windowHeight, x, y };
}

function applyWindowBounds(win, nextBounds = {}) {
  if (!win || win.isDestroyed()) return null;
  const current = win.getBounds();
  const normalized = normalizeWindowBounds({ ...current, ...nextBounds, width: WINDOW_WIDTH }) || current;
  const display = screen.getDisplayNearestPoint({ x: normalized.x + 20, y: normalized.y + 20 });
  const area = display.workArea;
  const height = normalizeWindowHeight(normalized.height);
  const x = Math.min(Math.max(normalized.x, area.x), area.x + area.width - WINDOW_WIDTH);
  const y = Math.min(Math.max(normalized.y, area.y), area.y + area.height - height);
  const bounds = { x, y, width: WINDOW_WIDTH, height };
  win.setBounds(bounds, false);
  return win.getBounds();
}

function applyWindowHeight(win, height) {
  return applyWindowBounds(win, { height: normalizeWindowHeight(height) });
}

function createMonitorWindow() {
  perfMark('normalize initial bounds start');
  const savedWindowConfig = readWindowConfig();
  const bounds = normalizeBounds(savedWindowConfig.windowBounds || readWindowState());
  perfMark('normalize initial bounds end');
  let pageReady = false;
  let pendingShowEvent = false;

  perfMark('BrowserWindow constructor start');
  const win = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    minHeight: 120,
    maximizable: false,
    minimizable: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
  perfMark('BrowserWindow constructor end');

  // 预创建窗口并只加载一次页面；托盘点击只执行 show/hide。
  // Pre-create one BrowserWindow and load the page once; tray clicks only show/hide it.
  perfMark('loadFile start');
  win.loadFile(path.join(__dirname, 'index.html'));

  win.webContents.once('did-finish-load', () => {
    perfMark('did-finish-load');
    pageReady = true;
    if (pendingShowEvent && !win.isDestroyed()) {
      pendingShowEvent = false;
      win.webContents.send('panel:shown');
    }
  });

  win.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      win.hidePanel();
    }
  });

  win.on('moved', () => {
    const bounds = win.getBounds();
    saveWindowState(bounds);
    saveWindowConfig({ windowBounds: bounds });
  });

  win.showPanel = () => {
    if (win.isDestroyed()) return;
    perfMark('show window start');
    win.show();
    win.focus();
    perfMark('show window end');

    if (pageReady) {
      win.webContents.send('panel:shown');
    } else {
      pendingShowEvent = true;
    }
  };

  win.hidePanel = () => {
    if (win.isDestroyed()) return;
    {
      const bounds = win.getBounds();
      saveWindowState(bounds);
      saveWindowConfig({ windowBounds: bounds });
    }
    if (pageReady) win.webContents.send('panel:hidden');
    win.hide();
  };

  win.togglePanel = () => {
    if (win.isVisible()) {
      win.hidePanel();
    } else {
      win.showPanel();
    }
  };

  ipcMain.handle('window:hide', () => win.hidePanel());

  ipcMain.handle('window:getConfig', () => readWindowConfig());
  ipcMain.handle('window:getBounds', () => win.getBounds());
  ipcMain.handle('window:resizePreview', (_event, boundsUpdate = {}) => {
    return applyWindowBounds(win, boundsUpdate);
  });
  ipcMain.handle('window:saveBounds', () => {
    const bounds = win.getBounds();
    saveWindowState(bounds);
    return saveWindowConfig({ windowBounds: bounds });
  });
  ipcMain.handle('window:applyHeight', (_event, config = {}) => {
    const applied = applyWindowHeight(win, config.windowHeight);
    if (config.save) {
      return saveWindowConfig({ windowBounds: applied || win.getBounds() });
    }
    return readWindowConfig();
  });
  ipcMain.handle('window:saveConfig', (_event, config) => {
    const saved = saveWindowConfig(config);
    applyWindowHeight(win, saved.windowHeight);
    return saved;
  });
  ipcMain.handle('window:resetConfig', () => {
    const saved = resetWindowConfig();
    applyWindowHeight(win, saved.windowHeight);
    return saved;
  });
  ipcMain.handle('window:toggle-startup', (_event, enabled) => setStartupEnabled(enabled));
  ipcMain.handle('window:get-startup', () => getStartupEnabled());

  return win;
}

module.exports = { createMonitorWindow };




