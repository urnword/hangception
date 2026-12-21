'use strict';

// electron-builder afterPack hook:
// 1. Confirms the packaged resources/engine/ directory contains the target
//    platform's non-empty engine binary and data/ with every category file.
// 2. Prints the list of files found inside resources/engine/.
// 3. On Linux, guarantees the engine binary keeps executable permissions (0755).
const fs = require('fs');
const path = require('path');
const { verifyEngineDir } = require('./verify-engine');

exports.default = async function afterPack(context) {
  const platform = context.electronPlatformName;
  const resourcesDir =
    platform === 'darwin'
      ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, 'Contents', 'Resources')
      : path.join(context.appOutDir, 'resources');
  const engineDir = path.join(resourcesDir, 'engine');

  const result = verifyEngineDir(engineDir, platform);

  console.log(`[afterPack] Checking bundled engine in ${result.engineDir} (platform: ${result.platform})`);
  if (result.files.length > 0) {
    console.log(`[afterPack] Files found in resources/engine/ (${result.files.length}):`);
    for (const f of result.files) {
      console.log(`  - ${f.relPath} (${f.size} bytes)`);
    }
  } else {
    console.log('[afterPack] Files found in resources/engine/: (none)');
  }

  if (!result.ok) {
    const lines = [
      `[afterPack] Packaging verification FAILED for platform "${result.platform}".`,
      `Directory checked: ${result.engineDir}`,
      ...result.problems.map((p) => `  - ${p}`),
    ];
    throw new Error(lines.join('\n'));
  }

  if (result.platform === 'linux') {
    fs.chmodSync(result.binPath, 0o755);
    console.log(`[afterPack] Set executable permissions (0755) on ${result.binPath}`);
  }
};
