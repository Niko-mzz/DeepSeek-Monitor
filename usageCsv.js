// Legacy module intentionally disabled in the current simplified API Key checker.
// The current app does not import Usage CSV, read usage-cache.json, or display historical usage.

function notSupported() {
  return {
    source: 'usage_csv_disabled',
    sourceLabel: 'Usage CSV disabled',
    message: 'Usage CSV is disabled in the simplified API Key checker.',
  };
}

module.exports = {
  importUsageCsv: notSupported,
  getCachedUsage: notSupported,
  clearCachedUsage: notSupported,
  emptyUsageResult: notSupported,
};
