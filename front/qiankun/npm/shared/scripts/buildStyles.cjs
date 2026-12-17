// Copy runtime assets from src/assets to lib/assets.
const fs = require('fs');
const path = require('path');

const srcDir = path.resolve(__dirname, '../src/assets');
const destDir = path.resolve(__dirname, '../lib/assets');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const file of fs.readdirSync(src)) {
      copyRecursive(path.join(src, file), path.join(dest, file));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

copyRecursive(srcDir, destDir);
console.log(`Assets copied from ${srcDir} to ${destDir}`);

