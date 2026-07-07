const fs = require('fs');
const path = require('path');

module.exports = async function afterPack(context) {
  const localesDir = path.join(context.appOutDir, 'locales');
  const keep = new Set(['en-US.pak', 'zh-CN.pak']);

  if (!fs.existsSync(localesDir)) return;

  for (const fileName of fs.readdirSync(localesDir)) {
    if (!keep.has(fileName)) {
      fs.rmSync(path.join(localesDir, fileName), { force: true });
    }
  }
};
