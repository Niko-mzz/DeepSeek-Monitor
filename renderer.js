const { ipcRenderer } = require('electron');
const rendererStartAt = performance.now();
const rendererPerfEnabled = Boolean(process.defaultApp || process.env.AI_MONITOR_PERF === '1');

function rendererPerf(label) {
  if (!rendererPerfEnabled) return;
  console.log(`[renderer] ${label}: ${(performance.now() - rendererStartAt).toFixed(1)}ms`);
}

rendererPerf('script start');

const TEXT = {
  title: 'DeepSeek Monitor',
  notConfiguredKey: '\u672a\u914d\u7f6e API Key',
  notSaved: '\u672a\u4fdd\u5b58',
  unknown: '\u672a\u77e5\u72b6\u6001',
  noError: '\u6682\u65e0\u9519\u8bef\u3002',
  checkingFailed: '\u68c0\u67e5\u5931\u8d25',
  saveFailed: '\u4fdd\u5b58\u5931\u8d25',
  clearFailed: '\u6e05\u9664\u5931\u8d25',
  savedPrefix: 'API Key \u5df2\u4fdd\u5b58\uff1a',
  emptyKey: 'API Key \u4e3a\u7a7a\uff0c\u8bf7\u586b\u5199\u540e\u4fdd\u5b58\u3002',
  cleared: '\u5df2\u6e05\u9664\u672c\u5730 API Key\u3002',
  noModel: '\u6682\u65e0\u6a21\u578b\u6570\u636e\u3002',
  modelsHint: '\u4fdd\u5b58 API Key \u540e\u53ef\u83b7\u53d6 DeepSeek \u5b98\u65b9 /models \u8fd4\u56de\u7684\u6a21\u578b\u3002',
  modelsFail: '\u6a21\u578b\u5217\u8868\u83b7\u53d6\u5931\u8d25\u3002',
  testNotRun: '\u5c1a\u672a\u6267\u884c\u6d4b\u8bd5\u8c03\u7528\u3002',
  testing: '\u6b63\u5728\u53d1\u9001\u6700\u5c0f\u6d4b\u8bd5\u8bf7\u6c42...',
  testFail: '\u6d4b\u8bd5\u8c03\u7528\u5931\u8d25\u3002',
  state: '\u72b6\u6001',
  model: '\u4f7f\u7528\u6a21\u578b',
  unconfigured: '\u672a\u914d\u7f6e',
};

const shell = document.querySelector('#shell');
const loading = document.querySelector('#loading');
const closeBtn = document.querySelector('#closeBtn');
const settingsBtn = document.querySelector('#settingsBtn');
const closeSettingsBtn = document.querySelector('#closeSettingsBtn');
const settingsModal = document.querySelector('#settingsModal');
const settingsStatusEl = document.querySelector('#settingsStatus');
const resizeHandleTop = document.querySelector('#resizeHandleTop');
const resizeHandleBottom = document.querySelector('#resizeHandleBottom');
const refreshBtn = document.querySelector('#refreshBtn');
const titleEl = document.querySelector('#title');
const statusEl = document.querySelector('#status');
const apiKeyInput = document.querySelector('#apiKeyInput');
const baseUrlInput = document.querySelector('#baseUrlInput');
const saveConfigBtn = document.querySelector('#saveConfigBtn');
const clearConfigBtn = document.querySelector('#clearConfigBtn');
const checkBtn = document.querySelector('#checkBtn');
const modelsBtn = document.querySelector('#modelsBtn');
const testCallBtn = document.querySelector('#testCallBtn');
const keyMaskEl = document.querySelector('#keyMask');
const balanceEl = document.querySelector('#balance');
const balanceUpdatedAtEl = document.querySelector('#balanceUpdatedAt');
const keyStatusEl = document.querySelector('#keyStatus');
const balanceAvailabilityEl = document.querySelector('#balanceAvailability');
const modelListEl = document.querySelector('#modelList');
const modelsMessageEl = document.querySelector('#modelsMessage');
const testResultEl = document.querySelector('#testResult');
const errorBox = document.querySelector('#errorBox');
const titleBar = document.querySelector('.drag-region');
const scrollContainer = document.querySelector('#scrollContainer');
const firstScreen = document.querySelector('#firstScreen');

let isLoading = false;
let resizeState = null;


function numberFromCss(value) {
  const parsed = Number.parseFloat(value || '0');
  return Number.isFinite(parsed) ? parsed : 0;
}

function syncWindowToFirstScreen() {
  if (!scrollContainer) return;
  scrollContainer.scrollTop = 0;
}

function money(value, currency = '\u00A5') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '--';
  return `${currency}${Number(value).toFixed(2)}`;
}
function numberText(value) { if (value === null || value === undefined || Number.isNaN(Number(value))) return '--'; return Math.round(Number(value)).toLocaleString('en-US'); }
function timeText(iso) { if (!iso) return '--'; const date = new Date(iso); if (Number.isNaN(date.getTime())) return '--'; return date.toLocaleString('zh-CN', { hour12: false }); }
function setLoading(nextLoading) { isLoading = nextLoading; loading.classList.toggle('show', nextLoading); [refreshBtn, saveConfigBtn, clearConfigBtn, checkBtn, modelsBtn, testCallBtn].forEach((button) => { button.disabled = nextLoading; }); }
function setStatus(text, isError = false) { statusEl.innerHTML = `<span class="dot"></span>${text}`; statusEl.classList.toggle('error', isError); if (settingsStatusEl) settingsStatusEl.textContent = text; }
function setError(message, isError = false) { errorBox.textContent = message || TEXT.noError; errorBox.classList.toggle('error', isError); }


function openSettingsModal() {
  settingsModal.classList.add('open');
  settingsModal.setAttribute('aria-hidden', 'false');
  renderApiConfig();
  apiKeyInput.focus();
}
function closeSettingsModal() {
  settingsModal.classList.remove('open');
  settingsModal.setAttribute('aria-hidden', 'true');
}

async function renderApiConfig() {
  const startedAt = performance.now();
  const config = await ipcRenderer.invoke('api:getConfig');
  rendererPerf(`api config loaded in ${(performance.now() - startedAt).toFixed(1)}ms`);
  baseUrlInput.value = config.baseUrl || 'https://api.deepseek.com';
  keyMaskEl.textContent = config.hasApiKey ? config.maskedApiKey : TEXT.notSaved;
  if (!config.hasApiKey) setStatus(TEXT.notConfiguredKey, true);
  return config;
}
function renderBalance(balance) {
  const ok = Boolean(balance && balance.ok);
  setStatus(balance?.statusText || TEXT.unknown, !ok);
  keyStatusEl.textContent = balance?.statusText || TEXT.unknown;
  balanceEl.textContent = ok ? money(balance.amount, balance.currency || '\u00A5') : '--';
  balanceAvailabilityEl.textContent = balance?.availableText || '--';
  balanceUpdatedAtEl.textContent = timeText(balance?.updatedAt);
  if (balance?.message) setError(balance.message, !ok);
}
function renderModels(modelsResult) {
  const ok = Boolean(modelsResult && modelsResult.ok);
  modelsMessageEl.textContent = modelsResult?.message || (ok ? '' : TEXT.modelsFail);
  if (!ok && modelsResult?.message) setError(modelsResult.message, true);
  const models = Array.isArray(modelsResult?.models) ? modelsResult.models : [];
  if (!models.length) { modelListEl.innerHTML = `<div class="hint">${TEXT.noModel}</div>`; syncWindowToFirstScreen(); return; }
  modelListEl.innerHTML = models.map((model) => `<div class="model-item"><div><div class="model-id">${model.id}</div><div class="owned-by">owned_by: ${model.owned_by || '--'}</div></div></div>`).join('');
  syncWindowToFirstScreen();
}
function renderTestResult(result) {
  if (!result) { testResultEl.innerHTML = `<div class="hint">${TEXT.testNotRun}</div>`; return; }
  if (!result.ok) { testResultEl.innerHTML = `<div class="message error">${result.message || TEXT.testFail}</div>`; setError(result.message || TEXT.testFail, true); return; }
  testResultEl.innerHTML = `<div class="usage-item"><span>${TEXT.state}</span><strong>${result.statusText}</strong></div><div class="usage-item"><span>${TEXT.model}</span><strong>${result.model || '--'}</strong></div><div class="usage-item"><span>prompt_tokens</span><strong>${numberText(result.prompt_tokens)}</strong></div><div class="usage-item"><span>completion_tokens</span><strong>${numberText(result.completion_tokens)}</strong></div><div class="usage-item"><span>total_tokens</span><strong>${numberText(result.total_tokens)}</strong></div>`;
  setError(result.message, false);
}

async function loadData() {
  if (isLoading) return;
  rendererPerf('loadData start');
  setLoading(true);
  try {
    const { status, balance, models } = await ipcRenderer.invoke('api:getDashboardData');
    titleEl.textContent = TEXT.title;
    keyMaskEl.textContent = status.hasApiKey ? status.maskedApiKey : TEXT.notSaved;
    baseUrlInput.value = status.baseUrl || 'https://api.deepseek.com';
    renderBalance(balance);
    renderModels(models);
  } catch (error) { setStatus(TEXT.checkingFailed, true); setError(error.message, true); console.error(error); } finally { setLoading(false); rendererPerf('loadData end'); }
}
async function handleSaveConfig() {
  if (isLoading) return;
  setLoading(true);
  try {
    const saved = await ipcRenderer.invoke('api:saveConfig', { apiKey: apiKeyInput.value.trim(), baseUrl: baseUrlInput.value.trim() });
    apiKeyInput.value = '';
    keyMaskEl.textContent = saved.hasApiKey ? saved.maskedApiKey : TEXT.notSaved;
    setStatus(saved.statusText, !saved.hasApiKey);
    setError(saved.hasApiKey ? `${TEXT.savedPrefix}${saved.maskedApiKey}` : TEXT.emptyKey, !saved.hasApiKey);
  } catch (error) { setStatus(TEXT.saveFailed, true); setError(error.message, true); } finally { setLoading(false); }
}
async function handleClearConfig() {
  if (isLoading) return;
  setLoading(true);
  try {
    const cleared = await ipcRenderer.invoke('api:clearConfig');
    apiKeyInput.value = ''; keyMaskEl.textContent = TEXT.notSaved; setStatus(cleared.statusText || TEXT.cleared, true); balanceEl.textContent = '--'; keyStatusEl.textContent = TEXT.unconfigured; balanceAvailabilityEl.textContent = '--'; balanceUpdatedAtEl.textContent = '--'; modelListEl.innerHTML = `<div class="hint">${TEXT.noModel}</div>`; modelsMessageEl.textContent = TEXT.modelsHint; renderTestResult(null);
syncWindowToFirstScreen(); setError(TEXT.cleared, false);
  } catch (error) { setStatus(TEXT.clearFailed, true); setError(error.message, true); } finally { setLoading(false); }
}

async function handleGetModels() { if (isLoading) return; setLoading(true); try { renderModels(await ipcRenderer.invoke('api:getModels')); } catch (error) { modelsMessageEl.textContent = TEXT.modelsFail; setError(error.message, true); } finally { setLoading(false); } }
async function handleTestCall() { if (isLoading) return; setLoading(true); testResultEl.innerHTML = `<div class="hint">${TEXT.testing}</div>`; try { renderTestResult(await ipcRenderer.invoke('api:runTestCall')); } catch (error) { renderTestResult({ ok: false, message: error.message }); } finally { setLoading(false); } }


function clampResizeHeight(value, minHeight, maxHeight) {
  const height = Math.round(Number(value));
  if (!Number.isFinite(height)) return minHeight;
  return Math.min(Math.max(height, minHeight), maxHeight);
}

async function startResizeHeight(event, edge) {
  if (event.button !== 0) return;
  event.preventDefault();
  const [bounds, config] = await Promise.all([
    ipcRenderer.invoke('window:getBounds'),
    ipcRenderer.invoke('window:getConfig'),
  ]);
  resizeState = {
    edge,
    startY: event.screenY,
    startBounds: bounds,
    minHeight: Number(config.minHeight || 120),
    maxHeight: Number(config.maxHeight || 900),
  };
  document.body.style.cursor = 'ns-resize';
}

function handleResizeMove(event) {
  if (!resizeState) return;
  event.preventDefault();
  const deltaY = event.screenY - resizeState.startY;
  const { edge, startBounds, minHeight, maxHeight } = resizeState;
  let nextBounds;

  if (edge === 'top') {
    const nextHeight = clampResizeHeight(startBounds.height - deltaY, minHeight, maxHeight);
    const actualDeltaY = startBounds.height - nextHeight;
    nextBounds = {
      x: startBounds.x,
      y: startBounds.y + actualDeltaY,
      width: startBounds.width,
      height: nextHeight,
    };
  } else {
    nextBounds = {
      x: startBounds.x,
      y: startBounds.y,
      width: startBounds.width,
      height: clampResizeHeight(startBounds.height + deltaY, minHeight, maxHeight),
    };
  }

  ipcRenderer.invoke('window:resizePreview', nextBounds).catch((error) => console.error(error));
}

function endResizeHeight() {
  if (!resizeState) return;
  resizeState = null;
  document.body.style.cursor = '';
  ipcRenderer.invoke('window:saveBounds').catch((error) => console.error(error));
}

closeBtn.addEventListener('click', () => { shell.classList.add('hiding'); ipcRenderer.invoke('window:hide'); });
settingsBtn.addEventListener('click', openSettingsModal);
closeSettingsBtn.addEventListener('click', closeSettingsModal);
refreshBtn.addEventListener('click', loadData);
checkBtn.addEventListener('click', loadData);
saveConfigBtn.addEventListener('click', handleSaveConfig);
clearConfigBtn.addEventListener('click', handleClearConfig);
modelsBtn.addEventListener('click', handleGetModels);
testCallBtn.addEventListener('click', handleTestCall);
resizeHandleTop.addEventListener('mousedown', (event) => startResizeHeight(event, 'top'));
resizeHandleBottom.addEventListener('mousedown', (event) => startResizeHeight(event, 'bottom'));
document.addEventListener('mousemove', handleResizeMove);
document.addEventListener('mouseup', endResizeHeight);
ipcRenderer.on('panel:shown', () => {
  rendererPerf('panel shown');
  shell.classList.remove('hiding');
  shell.classList.add('visible');
  renderApiConfig();
  syncWindowToFirstScreen();
  requestAnimationFrame(() => {
    rendererPerf('deferred data load after first paint');
    loadData();
  });
});
ipcRenderer.on('panel:hidden', () => { shell.classList.add('hiding'); closeSettingsModal(); });
renderApiConfig();
renderTestResult(null);
syncWindowToFirstScreen();
rendererPerf('renderer init complete');
