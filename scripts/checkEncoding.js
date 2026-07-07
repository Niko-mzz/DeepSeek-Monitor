const fs = require('fs');
const path = require('path');

const root = process.cwd();
const files = ['index.html', 'renderer.js', 'api.js', 'config.js', 'main.js', 'README.md', 'package.json'];
const suspicious = ['????', 'API Key ??', '? Usage', '?3.30', '?16.50', '\uFFFD'];
let failed = false;

function fail(message) {
  failed = true;
  console.error(message);
}

for (const file of files) {
  const filePath = path.join(root, file);
  if (!fs.existsSync(filePath)) continue;
  const raw = fs.readFileSync(filePath);
  const text = raw.toString('utf8');
  if (text.includes('\uFFFD')) fail(`${file}: contains Unicode replacement character`);
  for (const pattern of suspicious) {
    if (pattern !== '\uFFFD' && text.includes(pattern)) fail(`${file}: contains suspicious mojibake pattern ${pattern}`);
  }
}

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!/<meta\s+charset=["']UTF-8["']/i.test(html)) fail('index.html: missing <meta charset="UTF-8">');

if (failed) process.exit(1);
console.log('Encoding check passed: UTF-8 meta exists and no known mojibake patterns were found.');
