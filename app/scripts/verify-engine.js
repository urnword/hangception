'use strict';

// Verifies that an engine resource directory contains the target platform's
// non-empty engine binary and a data/ directory with every category file
// declared in src/wordbank.cpp.
//
// CLI usage:
//   node scripts/verify-engine.js [--platform win|win32|linux|darwin] [--dir <path>]
//
// Exported for reuse by scripts/after-pack.js.
const fs = require('fs');
const path = require('path');

const APP_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(APP_DIR, '..');
const DEFAULT_STAGE_DIR = path.join(APP_DIR, 'resources', 'engine');
const WORDBANK_CPP = path.join(REPO_ROOT, 'src', 'wordbank.cpp');

function normalizePlatform(input) {
  const raw = String(input || process.platform).trim().toLowerCase();
  if (raw === 'win' || raw === 'win32' || raw === 'windows') return 'win32';
  if (raw === 'linux') return 'linux';
  if (raw === 'mac' || raw === 'darwin' || raw === 'macos') return 'darwin';
  throw new Error(`[verify-engine] Unsupported platform: "${input}"`);
}

function getBinaryName(platform) {
  return normalizePlatform(platform) === 'win32' ? 'game.exe' : 'game';
}

function getExpectedCategoryFiles() {
  if (!fs.existsSync(WORDBANK_CPP)) {
    throw new Error(`[verify-engine] Cannot read category table: missing ${WORDBANK_CPP}`);
  }
  const source = fs.readFileSync(WORDBANK_CPP, 'utf8');
  const match = source.match(/categoryTable\s*\[\s*\]\s*\[\s*2\s*\]\s*=\s*\{([\s\S]*?)\};/);
  if (!match) {
    throw new Error(`[verify-engine] Could not parse categoryTable from ${WORDBANK_CPP}`);
  }

  // Strip C++ single-line and block comments inside the initializer before matching entries.
  const body = match[1]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

  const files = [];
  const entryRe = /\{\s*"[^"]+"\s*,\s*"([^"]+)"\s*\}/g;
  let m;
  while ((m = entryRe.exec(body)) !== null) {
    files.push(m[1]);
  }

  if (files.length === 0) {
    throw new Error(`[verify-engine] No category files found in categoryTable in ${WORDBANK_CPP}`);
  }
  return files;
}

function listFilesRecursive(dir, baseDir) {
  const root = baseDir || dir;
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath, root));
    } else if (entry.isFile()) {
      const size = fs.statSync(fullPath).size;
      results.push({
        relPath: path.relative(root, fullPath).split(path.sep).join('/'),
        fullPath,
        size,
      });
    }
  }
  return results;
}

function verifyEngineDir(engineDir, platform) {
  const resolvedDir = path.resolve(engineDir);
  const normPlatform = normalizePlatform(platform);
  const binName = getBinaryName(normPlatform);
  const binPath = path.join(resolvedDir, binName);
  const dataDir = path.join(resolvedDir, 'data');
  const expectedCategories = getExpectedCategoryFiles();
  const problems = [];

  if (!fs.existsSync(resolvedDir)) {
    problems.push(`Missing engine directory: ${resolvedDir}`);
  } else if (!fs.statSync(resolvedDir).isDirectory()) {
    problems.push(`Engine path is not a directory: ${resolvedDir}`);
  }

  let binSize = 0;
  if (!fs.existsSync(binPath)) {
    problems.push(`Missing engine binary (${binName}): ${binPath}`);
  } else {
    const stat = fs.statSync(binPath);
    if (!stat.isFile()) {
      problems.push(`Engine binary path is not a file: ${binPath}`);
    } else if (stat.size === 0) {
      problems.push(`Engine binary is empty (0 bytes): ${binPath}`);
    } else {
      binSize = stat.size;
    }
  }

  if (!fs.existsSync(dataDir)) {
    problems.push(`Missing data directory: ${dataDir}`);
  } else if (!fs.statSync(dataDir).isDirectory()) {
    problems.push(`Data path is not a directory: ${dataDir}`);
  } else {
    for (const file of expectedCategories) {
      const catPath = path.join(dataDir, file);
      if (!fs.existsSync(catPath)) {
        problems.push(`Missing category file (${file}): ${catPath}`);
      } else {
        const stat = fs.statSync(catPath);
        if (!stat.isFile()) {
          problems.push(`Category path is not a file (${file}): ${catPath}`);
        } else if (stat.size === 0) {
          problems.push(`Category file is empty (0 bytes) (${file}): ${catPath}`);
        }
      }
    }
  }

  const files = listFilesRecursive(resolvedDir);
  return {
    ok: problems.length === 0,
    platform: normPlatform,
    engineDir: resolvedDir,
    binName,
    binPath,
    binSize,
    dataDir,
    expectedCategories,
    files,
    problems,
  };
}

function parseCliArgs(argv) {
  let platform = process.platform;
  let dir = DEFAULT_STAGE_DIR;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--platform' && i + 1 < argv.length) {
      platform = argv[++i];
    } else if (arg.startsWith('--platform=')) {
      platform = arg.slice('--platform='.length);
    } else if (arg === '--dir' && i + 1 < argv.length) {
      dir = argv[++i];
    } else if (arg.startsWith('--dir=')) {
      dir = arg.slice('--dir='.length);
    }
  }
  return { platform, dir };
}

function runCli() {
  const { platform, dir } = parseCliArgs(process.argv.slice(2));
  let result;
  try {
    result = verifyEngineDir(dir, platform);
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(1);
  }

  if (!result.ok) {
    console.error(`[verify-engine] Verification FAILED for platform "${result.platform}".`);
    console.error(`[verify-engine] Directory checked: ${result.engineDir}`);
    for (const problem of result.problems) {
      console.error(`  - ${problem}`);
    }
    process.exit(1);
  }

  console.log(`[verify-engine] OK (${result.platform}) — ${result.engineDir}`);
  console.log(`[verify-engine] Engine binary: ${result.binPath} (${result.binSize} bytes)`);
  console.log(
    `[verify-engine] Category files (${result.expectedCategories.length}): ${result.expectedCategories.join(', ')}`
  );
  console.log(`[verify-engine] Files found (${result.files.length}):`);
  for (const f of result.files) {
    console.log(`  - ${f.relPath} (${f.size} bytes)`);
  }
}

if (require.main === module) {
  runCli();
}

module.exports = {
  verifyEngineDir,
  getExpectedCategoryFiles,
  getBinaryName,
  normalizePlatform,
  listFilesRecursive,
};
