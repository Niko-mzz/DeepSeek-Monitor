const electron = require('electron');
const { readApiConfig, saveApiConfig, clearApiConfig, maskApiKey, DEFAULT_API_CONFIG, getApiConfigPath } = require('./config');

const app = electron.app;
const TEST_MODEL = 'deepseek-v4-flash';

const TEXT = {
  savedNotChecked: '\u5df2\u4fdd\u5b58\uff0c\u672a\u68c0\u67e5',
  notConfigured: '\u672a\u914d\u7f6e API Key',
  cleared: '\u5df2\u6e05\u9664 API Key',
  emptyKey: 'API Key \u4e3a\u7a7a',
  invalidKey: 'API Key \u65e0\u6548\u6216\u8ba4\u8bc1\u5931\u8d25',
  insufficientBalance: '\u4f59\u989d\u4e0d\u8db3',
  rateLimited: '\u8bf7\u6c42\u8fc7\u5feb',
  serverError: '\u670d\u52a1\u5668\u9519\u8bef',
  serverBusy: '\u670d\u52a1\u5668\u7e41\u5fd9',
  networkError: '\u7f51\u7edc\u9519\u8bef',
  jsonError: 'JSON \u89e3\u6790\u5931\u8d25',
  apiError: '\u63a5\u53e3\u9519\u8bef',
  fillKey: '\u8bf7\u5148\u586b\u5199 DeepSeek API Key',
  keyUsable: 'API Key \u53ef\u7528',
  balanceEnough: '\u4f59\u989d\u5145\u8db3 / \u53ef\u7528',
  balanceUnavailable: '\u4f59\u989d\u4e0d\u8db3\u6216\u4e0d\u53ef\u7528',
  balanceFromApi: '\u4f59\u989d\u6765\u81ea DeepSeek \u5b98\u65b9 /user/balance \u63a5\u53e3\u3002',
  balanceShapeError: 'DeepSeek /user/balance \u8fd4\u56de\u4e2d\u6ca1\u6709 balance_infos[].total_balance',
  modelsOk: '\u6a21\u578b\u5217\u8868\u83b7\u53d6\u6210\u529f',
  modelsFail: '\u6a21\u578b\u5217\u8868\u83b7\u53d6\u5931\u8d25',
  modelsEmpty: '\u6a21\u578b\u5217\u8868\u4e3a\u7a7a\u3002',
  saveKeyForModels: '\u8bf7\u5148\u4fdd\u5b58 API Key \u540e\u518d\u83b7\u53d6\u6a21\u578b\u5217\u8868\u3002',
  testOk: '\u6d4b\u8bd5\u8c03\u7528\u6210\u529f',
  testUsageNote: '\u8be5 usage \u53ea\u4ee3\u8868\u672c\u6b21\u6d4b\u8bd5\u8c03\u7528\uff0c\u4e0d\u4ee3\u8868\u4eca\u65e5\u3001\u672c\u6708\u6216\u5386\u53f2\u7528\u91cf\u3002',
};

class DeepSeekApiError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'DeepSeekApiError';
    this.status = details.status;
    this.code = details.code;
    this.data = details.data;
    this.kind = details.kind || 'api_error';
  }
}

function isDevMode() { return !app || !app.isPackaged; }
function debugLog(label, value) { if (isDevMode()) console.log(label, value); }

function getSafeConfig(config) {
  return { baseUrl: config.baseUrl || DEFAULT_API_CONFIG.baseUrl, hasApiKey: Boolean(config.apiKey), maskedApiKey: maskApiKey(config.apiKey), apiKeyLength: config.apiKey ? config.apiKey.length : 0, configPath: getApiConfigPath() };
}
function getApiConfig() { return getSafeConfig(readApiConfig()); }
function saveConfig(nextConfig) {
  const saved = saveApiConfig(nextConfig);
  const reread = readApiConfig();
  debugLog('Config path:', getApiConfigPath());
  debugLog('Has API Key:', Boolean(reread.apiKey));
  debugLog('API Key length:', reread.apiKey ? reread.apiKey.length : 0);
  debugLog('API Key prefix:', reread.apiKey ? reread.apiKey.slice(0, 4) : '');
  debugLog('Base URL:', reread.baseUrl);
  return { ...getSafeConfig(saved), statusText: saved.apiKey ? TEXT.savedNotChecked : TEXT.notConfigured };
}
function clearConfig() { return { ...getSafeConfig(clearApiConfig()), statusText: TEXT.cleared }; }

function chooseBalanceInfo(balanceInfos = []) { return Array.isArray(balanceInfos) ? (balanceInfos.find((item) => item.currency === 'CNY') || balanceInfos[0] || null) : null; }
function currencySymbol(currency) { if (currency === 'CNY') return '\u00A5'; if (currency === 'USD') return '$'; return currency ? `${currency} ` : ''; }
function errorKindFromStatus(status) { if (status === 401 || status === 403) return 'invalid_key'; if (status === 402) return 'insufficient_balance'; if (status === 429) return 'rate_limited'; if (status === 500) return 'server_error'; if (status === 503) return 'server_busy'; return 'api_error'; }
function statusTextForError(error) {
  if (error.kind === 'empty_key') return TEXT.emptyKey;
  if (error.kind === 'invalid_key') return TEXT.invalidKey;
  if (error.kind === 'insufficient_balance') return TEXT.insufficientBalance;
  if (error.kind === 'rate_limited') return TEXT.rateLimited;
  if (error.kind === 'server_error') return TEXT.serverError;
  if (error.kind === 'server_busy') return TEXT.serverBusy;
  if (error.kind === 'network_error') return TEXT.networkError;
  if (error.kind === 'json_parse_error') return TEXT.jsonError;
  return TEXT.apiError;
}

async function parseJsonResponse(response) {
  const text = await response.text();
  try { return text ? JSON.parse(text) : {}; } catch (error) { throw new DeepSeekApiError(`${TEXT.jsonError}\uff1a${error.message}`, { kind: 'json_parse_error', status: response.status, data: { raw: text } }); }
}

async function requestDeepSeek(config, path, options = {}) {
  if (!config.apiKey) throw new DeepSeekApiError(TEXT.fillKey, { kind: 'empty_key' });
  const url = `${config.baseUrl}${path}`;
  debugLog('Config path:', getApiConfigPath());
  debugLog('Has API Key:', Boolean(config.apiKey));
  debugLog('API Key length:', config.apiKey ? config.apiKey.length : 0);
  debugLog('API Key prefix:', config.apiKey ? config.apiKey.slice(0, 4) : '');
  debugLog('Base URL:', config.baseUrl);
  debugLog('Request URL:', url);
  let response;
  try {
    response = await fetch(url, { method: options.method || 'GET', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}`, ...(options.headers || {}) }, body: options.body ? JSON.stringify(options.body) : undefined });
  } catch (error) { throw new DeepSeekApiError(error.message, { kind: 'network_error' }); }
  debugLog('HTTP status code:', response.status);
  const data = await parseJsonResponse(response);
  if (!response.ok) {
    const code = data?.error?.code || data?.code || '';
    const message = data?.error?.message || data?.message || `HTTP ${response.status}`;
    debugLog('DeepSeek error code:', code);
    debugLog('DeepSeek error message:', message);
    throw new DeepSeekApiError(message, { kind: errorKindFromStatus(response.status), status: response.status, code, data });
  }
  return data;
}

function apiErrorResult(error, source) {
  const statusText = statusTextForError(error);
  return { source, ok: false, statusText, status: error.status || null, code: error.code || '', message: error.status ? `${statusText}\uff08HTTP ${error.status}\uff09\uff1a${error.message}` : `${statusText}\uff1a${error.message}`, raw: error.data || null, updatedAt: new Date().toISOString() };
}

async function getBalance() {
  const config = readApiConfig();
  try {
    const raw = await requestDeepSeek(config, '/user/balance');
    const info = chooseBalanceInfo(raw.balance_infos);
    if (!info || info.total_balance === undefined) throw new DeepSeekApiError(TEXT.balanceShapeError, { kind: 'api_error', data: raw });
    const amount = Number(info.total_balance);
    const currencyCode = info.currency || 'CNY';
    const isAvailable = Boolean(raw.is_available);
    return { source: 'deepseek_balance_api', ok: true, statusText: TEXT.keyUsable, keyAvailable: true, balanceSufficient: isAvailable, availableText: isAvailable ? TEXT.balanceEnough : TEXT.balanceUnavailable, currency: currencySymbol(currencyCode), currencyCode, amount: Number.isFinite(amount) ? amount : null, raw, message: TEXT.balanceFromApi, updatedAt: new Date().toISOString() };
  } catch (error) { return { ...apiErrorResult(error, 'deepseek_balance_error'), keyAvailable: false, balanceSufficient: false, availableText: statusTextForError(error), currency: '\u00A5', currencyCode: 'CNY', amount: null }; }
}

async function getModels() {
  const config = readApiConfig();
  try {
    const raw = await requestDeepSeek(config, '/models');
    const models = Array.isArray(raw.data) ? raw.data.map((model) => ({ id: model.id || '', owned_by: model.owned_by || '' })).filter((model) => model.id) : [];
    return { source: 'deepseek_models_api', ok: true, statusText: TEXT.modelsOk, models, raw, message: models.length ? `\u5df2\u83b7\u53d6 ${models.length} \u4e2a\u53ef\u7528\u6a21\u578b\u3002` : TEXT.modelsEmpty, updatedAt: new Date().toISOString() };
  } catch (error) { return { ...apiErrorResult(error, 'deepseek_models_error'), statusText: TEXT.modelsFail, models: [] }; }
}

async function runTestCall() {
  const config = readApiConfig();
  try {
    const raw = await requestDeepSeek(config, '/chat/completions', { method: 'POST', body: { model: TEST_MODEL, messages: [{ role: 'user', content: 'hi' }], stream: false } });
    const usage = raw.usage || {};
    return { source: 'deepseek_chat_completions', ok: true, statusText: TEXT.testOk, model: raw.model || TEST_MODEL, prompt_tokens: usage.prompt_tokens ?? null, completion_tokens: usage.completion_tokens ?? null, total_tokens: usage.total_tokens ?? null, raw, message: TEXT.testUsageNote, updatedAt: new Date().toISOString() };
  } catch (error) { return { ...apiErrorResult(error, 'deepseek_test_call_error'), model: TEST_MODEL, prompt_tokens: null, completion_tokens: null, total_tokens: null }; }
}

async function getDashboardData() {
  const status = getApiConfig();
  const balancePromise = getBalance();
  const modelsPromise = status.hasApiKey
    ? getModels()
    : Promise.resolve({ source: 'models_not_requested', ok: false, statusText: TEXT.notConfigured, models: [], message: TEXT.saveKeyForModels, updatedAt: null });
  const [balance, models] = await Promise.all([balancePromise, modelsPromise]);
  return { status, balance, models };
}
async function testConnection() { return getBalance(); }

module.exports = { getApiConfig, saveConfig, clearConfig, getBalance, getModels, runTestCall, getDashboardData, testConnection };
