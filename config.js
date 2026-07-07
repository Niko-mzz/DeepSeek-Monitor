const fs = require('fs');
const path = require('path');
const os = require('os');
const electron = require('electron');
const { performance } = require('perf_hooks');

const app = electron.app;
const APP_DIR_NAME = 'AI API Monitor';
const WINDOW_STATE_FILE = 'window-state.json';
const WINDOW_CONFIG_FILE = 'window-config.json';
const API_CONFIG_FILE = 'api-config.json';
const WINDOW_HEIGHT_LIMITS = {
  min: 120,
  max: 900,
  default: 560,
};
const DEFAULT_API_CONFIG = {
  apiKey: '',
  baseUrl: 'https://api.deepseek.com',
};

function getUserDataDir() {
  if (app && typeof app.getPath === 'function') {
    return app.getPath('userData');
  }

  const roaming = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(roaming, APP_DIR_NAME);
}

function getUserDataPath(fileName) {
  return path.join(getUserDataDir(), fileName);
}

function getApiConfigPath() {
  return getUserDataPath(API_CONFIG_FILE);
}

function getWindowConfigPath() {
  return getUserDataPath(WINDOW_CONFIG_FILE);
}

function readJson(fileName, fallback = null) {
  const startedAt = performance.now();
  try {
    const raw = fs.readFileSync(getUserDataPath(fileName), 'utf8');
    const parsed = JSON.parse(raw);
    logConfigRead(fileName, startedAt, true);
    return parsed;
  } catch {
    logConfigRead(fileName, startedAt, false);
    return fallback;
  }
}

function logConfigRead(fileName, startedAt, ok) {
  if (!app || (app.isPackaged && process.env.AI_MONITOR_PERF !== '1')) return;
  const elapsed = (performance.now() - startedAt).toFixed(1);
  console.log(`[startup] config read ${fileName} ${ok ? 'ok' : 'fallback'}: ${elapsed}ms`);
}

function writeJson(fileName, value) {
  fs.mkdirSync(getUserDataDir(), { recursive: true });
  fs.writeFileSync(getUserDataPath(fileName), JSON.stringify(value, null, 2), 'utf8');
}

function readWindowState() {
  return readJson(WINDOW_STATE_FILE, null);
}

function saveWindowState(bounds) {
  if (!bounds || typeof bounds.x !== 'number' || typeof bounds.y !== 'number') return;
  writeJson(WINDOW_STATE_FILE, { x: bounds.x, y: bounds.y });
}

function normalizeWindowHeight(value) {
  const height = Math.round(Number(value));
  if (!Number.isFinite(height)) return WINDOW_HEIGHT_LIMITS.default;
  return Math.min(Math.max(height, WINDOW_HEIGHT_LIMITS.min), WINDOW_HEIGHT_LIMITS.max);
}

function normalizeWindowBounds(bounds = {}) {
  const x = Math.round(Number(bounds.x));
  const y = Math.round(Number(bounds.y));
  const width = Math.round(Number(bounds.width));
  const height = normalizeWindowHeight(bounds.height ?? bounds.windowHeight);

  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

  return {
    x,
    y,
    width: Number.isFinite(width) && width > 0 ? width : 430,
    height,
  };
}

function readWindowConfig() {
  const saved = readJson(WINDOW_CONFIG_FILE, {});
  const windowBounds = normalizeWindowBounds(saved.windowBounds || saved);
  const windowHeight = windowBounds ? windowBounds.height : normalizeWindowHeight(saved.windowHeight);
  return {
    windowHeight,
    windowBounds,
    minHeight: WINDOW_HEIGHT_LIMITS.min,
    maxHeight: WINDOW_HEIGHT_LIMITS.max,
    defaultHeight: WINDOW_HEIGHT_LIMITS.default,
    configPath: getWindowConfigPath(),
  };
}

function saveWindowConfig(nextConfig = {}) {
  const existing = readWindowConfig();
  const windowBounds = normalizeWindowBounds(nextConfig.windowBounds || nextConfig);
  const config = windowBounds
    ? { windowBounds }
    : {
      windowHeight: normalizeWindowHeight(nextConfig.windowHeight ?? existing.windowHeight),
    };
  writeJson(WINDOW_CONFIG_FILE, config);
  return readWindowConfig();
}

function resetWindowConfig() {
  return saveWindowConfig({ windowHeight: WINDOW_HEIGHT_LIMITS.default });
}

function normalizeBaseUrl(baseUrl) {
  const value = String(baseUrl || DEFAULT_API_CONFIG.baseUrl).trim();
  return value.replace(/\/+$/, '') || DEFAULT_API_CONFIG.baseUrl;
}

function readApiConfig() {
  const saved = readJson(API_CONFIG_FILE, {});
  return {
    ...DEFAULT_API_CONFIG,
    ...saved,
    apiKey: String(saved.apiKey || '').trim(),
    baseUrl: normalizeBaseUrl(saved.baseUrl),
  };
}

function saveApiConfig(nextConfig) {
  const config = {
    apiKey: String(nextConfig.apiKey || '').trim(),
    baseUrl: normalizeBaseUrl(nextConfig.baseUrl),
  };
  writeJson(API_CONFIG_FILE, config);
  return readApiConfig();
}

function clearApiConfig() {
  writeJson(API_CONFIG_FILE, { ...DEFAULT_API_CONFIG });
  return readApiConfig();
}

function maskApiKey(apiKey) {
  const value = String(apiKey || '').trim();
  if (!value) return '';
  if (value.length <= 10) return `${value.slice(0, 2)}****${value.slice(-2)}`;
  return `${value.slice(0, 6)}****${value.slice(-4)}`;
}

function getStartupEnabled() {
  return app.getLoginItemSettings().openAtLogin;
}

function setStartupEnabled(enabled) {
  app.setLoginItemSettings({ openAtLogin: Boolean(enabled), path: process.execPath });
  return getStartupEnabled();
}

module.exports = {
  readWindowState,
  saveWindowState,
  readWindowConfig,
  saveWindowConfig,
  resetWindowConfig,
  normalizeWindowHeight,
  normalizeWindowBounds,
  getStartupEnabled,
  setStartupEnabled,
  readApiConfig,
  saveApiConfig,
  clearApiConfig,
  maskApiKey,
  DEFAULT_API_CONFIG,
  getApiConfigPath,
  getWindowConfigPath,
  WINDOW_HEIGHT_LIMITS,
};
