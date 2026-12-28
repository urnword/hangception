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

function parsePlatformArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--platform' && i + 1 < argv.length) return argv[i + 1];
    if (arg.startsWith('--platform=')) return arg.slice('--platform='.length);
  }
  return process.platform;
}

function normalizePlatform(input) {
  const raw = String(input || process.platform).trim().toLowerCase();
  if (raw === 'win' || raw === 'win32' || raw === 'windows') return 'win32';
  if (raw === 'linux') return 'linux';
  if (raw === 'mac' || raw === 'darwin' || raw === 'macos') return 'darwin';
  console.error(`[stage-engine] ERROR: Unsupported platform "${input}".`);
  process.exit(1);
}

const HOST_IS_WIN = process.platform === 'win32';
const TARGET_PLATFORM = normalizePlatform(parsePlatformArg(process.argv.slice(2)));
const TARGET_IS_WIN = TARGET_PLATFORM === 'win32';
const IS_CROSS_WIN = TARGET_IS_WIN && !HOST_IS_WIN;
const BIN_NAME = TARGET_IS_WIN ? 'game.exe' : 'game';
const DEST_BIN = path.join(STAGE_DIR, BIN_NAME);

const skipBuild = process.argv.includes('--skip-build');

function getCommandVersion(cmd) {
  const res = spawnSync(cmd, ['--version'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: HOST_IS_WIN,
  });
  if (res.error || res.status !== 0) return null;
  const output = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
  return output.split(/\r?\n/)[0] || cmd;
}

function readCmakeCompilerInfo(buildDir) {
  const cachePath = path.join(buildDir, 'CMakeCache.txt');
  if (!fs.existsSync(cachePath)) return null;
  try {
    const content = fs.readFileSync(cachePath, 'utf8');
    const generator = content.match(/^CMAKE_GENERATOR:[^=]*=(.+)$/m);
    const compiler = content.match(/^CMAKE_CXX_COMPILER:[^=]*=(.+)$/m);
    const compilerId = content.match(/^CMAKE_CXX_COMPILER_ID:[^=]*=(.+)$/m);
    const parts = [];
    if (generator) parts.push(`generator: ${generator[1].trim()}`);
    if (compilerId) parts.push(`compiler: ${compilerId[1].trim()}`);
    if (compiler) parts.push(`path: ${compiler[1].trim()}`);
    return parts.length > 0 ? parts.join(', ') : null;
  } catch (_) {
    return null;
  }
}

function run(cmd, args, cwd) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd: cwd || REPO_ROOT,
    stdio: 'inherit',
    shell: false,
  });
  if (res.error) {
    console.error(`[stage-engine] Failed to run "${cmd}": ${res.error.message}`);
    return false;
  }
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
  const attempts = [];

  // Cross-compiling Windows binary from a non-Windows host (e.g. Linux with MinGW-w64)
  if (IS_CROSS_WIN) {
    const mingwCmd = 'x86_64-w64-mingw32-g++';
    const mingwVersion = getCommandVersion(mingwCmd);
    if (mingwVersion) {
      attempts.push(`${mingwCmd} (${mingwVersion})`);
      console.log(`[stage-engine] Found ${mingwVersion} (cross-compiling for win32)`);
      const cppFiles = listCppSources();
      const args = ['-std=c++11', '-O2', '-Wall', '-Wextra', '-static', ...cppFiles, '-o', DEST_BIN];
      if (run(mingwCmd, args)) {
        return { ok: true, compiler: mingwVersion, builtFrom: path.resolve(DEST_BIN) };
      }
      console.warn(`[stage-engine] ${mingwCmd} build did not succeed.`);
    } else {
      console.log(`[stage-engine] ${mingwCmd} not found on PATH.`);
    }
    return { ok: false, attempts };
  }

  // Prefer CMake when available (works with MSVC static CRT on Windows or GCC/Clang on Linux)
  const cmakeVersion = getCommandVersion('cmake');
  if (cmakeVersion) {
    attempts.push(`cmake (${cmakeVersion})`);
    console.log(`[stage-engine] Found ${cmakeVersion}`);
    const cfgArgs = ['-S', REPO_ROOT, '-B', buildDir];
    if (TARGET_IS_WIN) {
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
        const compilerDetail = readCmakeCompilerInfo(buildDir);
        const compilerLabel = compilerDetail
          ? `${cmakeVersion} (${compilerDetail})`
          : cmakeVersion;
        fs.copyFileSync(built, DEST_BIN);
        return { ok: true, compiler: compilerLabel, builtFrom: path.resolve(built) };
      }
      console.warn(`[stage-engine] CMake finished, but ${BIN_NAME} was not found under ${buildDir}.`);
    } else {
      console.warn('[stage-engine] CMake build did not succeed; falling back to g++...');
    }
  } else {
    console.log('[stage-engine] CMake not found on PATH.');
  }

  // Fallback: direct g++ compile (static on Windows/MinGW so no extra DLLs are required)
  const gppVersion = getCommandVersion('g++');
  if (gppVersion) {
    attempts.push(`g++ (${gppVersion})`);
    console.log(`[stage-engine] Found ${gppVersion}`);
    const cppFiles = listCppSources();
    const args = ['-std=c++11', '-O2', '-Wall', '-Wextra'];
    if (TARGET_IS_WIN) args.push('-static');
    args.push(...cppFiles, '-o', DEST_BIN);
    if (run('g++', args)) {
      return { ok: true, compiler: gppVersion, builtFrom: path.resolve(DEST_BIN) };
    }
    console.warn('[stage-engine] g++ build did not succeed.');
  } else {
    console.log('[stage-engine] g++ not found on PATH.');
  }

  return { ok: false, attempts };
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

  let compilerUsed = null;
  let builtFrom = null;

  if (skipBuild) {
    const existing = firstExisting([
      path.join(REPO_ROOT, 'build-release', 'Release', BIN_NAME),
      path.join(REPO_ROOT, 'build-release', BIN_NAME),
      path.join(REPO_ROOT, 'build', 'Release', BIN_NAME),
      path.join(REPO_ROOT, 'build', BIN_NAME),
      path.join(REPO_ROOT, BIN_NAME),
    ]);
    if (!existing) {
      console.error(`[stage-engine] ERROR: --skip-build set, but ${BIN_NAME} was not found.`);
      console.error(`[stage-engine] Checked build-release/Release, build-release/, build/Release, build/, and repo root.`);
      process.exit(1);
    }
    compilerUsed = 'pre-built (--skip-build)';
    builtFrom = path.resolve(existing);
    console.log(`[stage-engine] Copying existing binary: ${builtFrom}`);
    fs.copyFileSync(existing, DEST_BIN);
  } else {
    const result = buildEngine();
    if (!result.ok) {
      if (result.attempts.length === 0) {
        console.error(
          `[stage-engine] ERROR: No C++ compiler or build tool found on PATH (checked: cmake, g++).`
        );
        console.error(
          `[stage-engine] Cannot build ${BIN_NAME}. Install CMake + Visual Studio Build Tools ("Desktop development with C++") or MSYS2 MinGW-w64 (g++) — see BUILD.md.`
        );
      } else {
        console.error(
          `[stage-engine] ERROR: Failed to build ${BIN_NAME} using: ${result.attempts.join(', ')}.`
        );
        console.error(
          `[stage-engine] Fix the compiler/build error above and re-run — see BUILD.md.`
        );
      }
      process.exit(1);
    }
    compilerUsed = result.compiler;
    builtFrom = result.builtFrom;
  }

  if (!fs.existsSync(DEST_BIN)) {
    console.error(`[stage-engine] ERROR: Expected staged binary is missing: ${path.resolve(DEST_BIN)}`);
    process.exit(1);
  }

  const binStat = fs.statSync(DEST_BIN);
  if (!binStat.isFile() || binStat.size === 0) {
    console.error(
      `[stage-engine] ERROR: Staged binary is invalid or empty (${binStat.size} bytes): ${path.resolve(DEST_BIN)}`
    );
    process.exit(1);
  }

  if (!TARGET_IS_WIN) {
    fs.chmodSync(DEST_BIN, 0o755);
  }

  if (!fs.existsSync(DATA_DIR)) {
    console.error(`[stage-engine] ERROR: Missing data directory: ${DATA_DIR}`);
    process.exit(1);
  }
  copyDirContents(DATA_DIR, STAGE_DATA_DIR);

  const dataFiles = fs.readdirSync(STAGE_DATA_DIR).sort();
  console.log(`[stage-engine] Compiler used: ${compilerUsed}`);
  if (builtFrom && builtFrom !== path.resolve(DEST_BIN)) {
    console.log(`[stage-engine] Built binary:  ${builtFrom}`);
  }
  console.log(`[stage-engine] Staged binary: ${path.resolve(DEST_BIN)} (${binStat.size} bytes)`);
  console.log(
    `[stage-engine] Staged ${dataFiles.length} data file(s) in ${path.resolve(STAGE_DATA_DIR)}: ${dataFiles.join(', ')}`
  );
}

main();
