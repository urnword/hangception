'use strict';

// electron-builder afterPack hook: guarantees the Linux engine binary keeps +x (0755)
// inside the packaged resources/engine/ directory before the AppImage squashfs is created.
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'linux') return;

  const engineBin = path.join(context.appOutDir, 'resources', 'engine', 'game');
  if (fs.existsSync(engineBin)) {
    fs.chmodSync(engineBin, 0o755);
    console.log(`[afterPack] Set executable permissions (0755) on ${engineBin}`);
  } else {
    throw new Error(`[afterPack] Expected bundled Linux engine binary at ${engineBin}`);
  }
};
