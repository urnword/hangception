'use strict';

// Builds the C++ engine for the current OS and stages the binary + data/ into
// app/resources/engine/ before electron-builder packages the app.
// Pass --skip-build to copy an already-built binary without recompiling.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const APP_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(APP_DIR, '..');
const SRC_DIR = path.join(REPO_ROOT, 'src');
const DATA_DIR = path.join(REPO_ROOT, 'data');
const STAGE_DIR = path.join(APP_DIR, 'resources', 'engine');
const STAGE_DATA_DIR = path.join(STAGE_DIR, 'data');

const IS_WIN = process.platform === 'win32';
const BIN_NAME = IS_WIN ? 'game.exe' : 'game';
const DEST_BIN = path.join(STAGE_DIR, BIN_NAME);

const skipBuild = process.argv.includes('--skip-build');

function hasCommand(cmd) {
  const res = spawnSync(cmd, ['--version'], { stdio: 'ignore', shell: IS_WIN });
  return res.status === 0;
}

function run(cmd, args, cwd) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd: cwd || REPO_ROOT,
    stdio: 'inherit',
    shell: false,
  });
  return res.status === 0;
}

function listCppSources() {
  return fs
    .readdirSync(SRC_DIR)
    .filter((f) => f.endsWith('.cpp'))
    .sort()
    .map((f) => path.join(SRC_DIR, f));
}

function firstExisting(paths) {
  for (const p of paths) {
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch (_) {
      // missing
    }
  }
  return null;
}

function buildEngine() {
  const buildDir = path.join(REPO_ROOT, 'build-release');

  // Prefer CMake when available (works with MSVC static CRT on Windows or GCC/Clang on Linux)
  if (hasCommand('cmake')) {
    const cfgArgs = ['-S', REPO_ROOT, '-B', buildDir];
    if (IS_WIN) {
      // Use static CRT (/MT) on MSVC so the bundled exe needs no VCRUNTIME redistributable
      cfgArgs.push(
        '-DCMAKE_POLICY_DEFAULT_CMP0091=NEW',
        '-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded'
      );
    } else {
      cfgArgs.push('-DCMAKE_BUILD_TYPE=Release');
    }

    if (run('cmake', cfgArgs) && run('cmake', ['--build', buildDir, '--config', 'Release'])) {
      const built = firstExisting([
        path.join(buildDir, 'Release', BIN_NAME),
        path.join(buildDir, BIN_NAME),
      ]);
      if (built) {
        fs.copyFileSync(built, DEST_BIN);
        return true;
      }
    }
    console.warn('[stage-engine] CMake build did not succeed; falling back to g++...');
  }

  // Fallback: direct g++ compile (static on Windows/MinGW so no extra DLLs are required)
  if (hasCommand('g++')) {
    const cppFiles = listCppSources();
    const args = ['-std=c++11', '-O2', '-Wall', '-Wextra'];
    if (IS_WIN) args.push('-static');
    args.push(...cppFiles, '-o', DEST_BIN);
    if (run('g++', args)) {
      return true;
    }
  }

  return false;
}

function copyDirContents(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirContents(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main() {
  // Clean staging folder so stale binaries from another OS are never bundled
  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });

  if (skipBuild) {
    const existing = firstExisting([
      path.join(REPO_ROOT, 'build-release', 'Release', BIN_NAME),
      path.join(REPO_ROOT, 'build-release', BIN_NAME),
      path.join(REPO_ROOT, 'build', 'Release', BIN_NAME),
      path.join(REPO_ROOT, 'build', BIN_NAME),
      path.join(REPO_ROOT, BIN_NAME),
    ]);
    if (!existing) {
      console.error(`[stage-engine] --skip-build set, but ${BIN_NAME} was not found.`);
      process.exit(1);
    }
    console.log(`[stage-engine] Copying existing binary: ${existing}`);
    fs.copyFileSync(existing, DEST_BIN);
  } else {
    const ok = buildEngine();
    if (!ok || !fs.existsSync(DEST_BIN)) {
      console.error(
        `[stage-engine] Failed to build ${BIN_NAME}. Install CMake + C++11 compiler (g++ or MSVC) — see BUILD.md.`
      );
      process.exit(1);
    }
  }

  if (!IS_WIN) {
    fs.chmodSync(DEST_BIN, 0o755);
  }

  if (!fs.existsSync(DATA_DIR)) {
    console.error(`[stage-engine] Missing data directory: ${DATA_DIR}`);
    process.exit(1);
  }
  copyDirContents(DATA_DIR, STAGE_DATA_DIR);

  const dataFiles = fs.readdirSync(STAGE_DATA_DIR);
  console.log(`[stage-engine] Staged ${DEST_BIN}`);
  console.log(`[stage-engine] Staged ${dataFiles.length} data file(s) in ${STAGE_DATA_DIR}: ${dataFiles.join(', ')}`);
}

main();
