'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { app, BrowserWindow, ipcMain } = require('electron');

const IS_WIN = process.platform === 'win32';
const ENGINE_EXE = IS_WIN ? 'game.exe' : 'game';
const ALT_ENGINE_EXE = IS_WIN ? 'engine.exe' : 'engine';

// Single config constant for engine binary and data directory paths.
// Packaging (Phase 5) only needs to update this config to read from process.resourcesPath.
const ENGINE_CONFIG = {
  // Primary dev path from DESIGN.md (/engine/build), followed by fallbacks for the
  // current repo-root layout (/build or repo root) and MSVC multi-config folders.
  binaryCandidates: [
    path.resolve(__dirname, '..', 'engine', 'build', ENGINE_EXE),
    path.resolve(__dirname, '..', 'engine', 'build', 'Release', ENGINE_EXE),
    path.resolve(__dirname, '..', 'engine', 'build', 'Debug', ENGINE_EXE),
    path.resolve(__dirname, '..', 'engine', 'build', ALT_ENGINE_EXE),
    path.resolve(__dirname, '..', 'build', ENGINE_EXE),
    path.resolve(__dirname, '..', 'build', 'Release', ENGINE_EXE),
    path.resolve(__dirname, '..', 'build', 'Debug', ENGINE_EXE),
    path.resolve(__dirname, '..', ENGINE_EXE),
  ],
  dataDirCandidates: [
    path.resolve(__dirname, '..', 'engine', 'data'),
    path.resolve(__dirname, '..', 'data'),
  ],
};

let mainWindow = null;
let engineProc = null;
let isQuitting = false;
let engineState = { status: 'stopped', error: null };

function firstExistingFile(candidates) {
  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch (_) {
      // ignore missing path
    }
  }
  return null;
}

function firstExistingDir(candidates) {
  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isDirectory()) return candidate;
    } catch (_) {
      // ignore missing path
    }
  }
  return null;
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    mainWindow.webContents.send(channel, payload);
  }
}

function reportEngineError(title, message, detail) {
  const errInfo = { title, message, detail: detail || '' };
  engineState = { status: 'error', error: errInfo };
  sendToRenderer('engine:error', errInfo);
}

function stopEngine() {
  if (!engineProc) return;
  const proc = engineProc;
  engineProc = null;
  proc._intentionalStop = true;

  try {
    if (proc.stdin && !proc.stdin.destroyed && proc.stdin.writable) {
      proc.stdin.write('{"cmd":"quit"}\n');
      proc.stdin.end();
    }
  } catch (_) {
    // ignore broken pipe during shutdown
  }

  const timer = setTimeout(() => {
    try {
      if (proc.exitCode === null && proc.signalCode === null) {
        proc.kill();
      }
    } catch (_) {
      // ignore if already exited
    }
  }, 500);
  if (typeof timer.unref === 'function') timer.unref();
}

function startEngine() {
  stopEngine();

  const binaryPath = firstExistingFile(ENGINE_CONFIG.binaryCandidates);
  if (!binaryPath) {
    reportEngineError(
      'Engine Binary Not Found',
      'Could not find the C++ game engine binary. Build the engine first, then click Restart.',
      `Looked in:\n${ENGINE_CONFIG.binaryCandidates.join('\n')}`
    );
    return;
  }

  const dataDir = firstExistingDir(ENGINE_CONFIG.dataDirCandidates);
  const args = ['--json'];
  if (dataDir) {
    args.push('--data-dir', dataDir);
  }

  let proc;
  try {
    proc = spawn(binaryPath, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
  } catch (err) {
    reportEngineError(
      'Failed to Start Engine',
      'The game engine could not be launched.',
      String(err && err.message ? err.message : err)
    );
    return;
  }

  proc._intentionalStop = false;
  engineProc = proc;
  engineState = { status: 'running', error: null };

  let stdoutBuffer = '';
  let stderrChunks = '';

  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    if (proc !== engineProc) return;
    stdoutBuffer += chunk;
    const lines = stdoutBuffer.split('\n');
    stdoutBuffer = lines.pop();

    for (const rawLine of lines) {
      const line = rawLine.replace(/\r$/, '').trim();
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        sendToRenderer('engine:message', msg);
      } catch (err) {
        console.error('[engine] Malformed JSON line:', line, err);
        sendToRenderer('engine:message', {
          type: 'error',
          message: 'Received an unreadable message from the engine.',
        });
      }
    }
  });

  proc.stderr.setEncoding('utf8');
  proc.stderr.on('data', (chunk) => {
    if (proc !== engineProc) return;
    stderrChunks += chunk;
    if (stderrChunks.length > 4000) {
      stderrChunks = stderrChunks.slice(-4000);
    }
  });

  if (proc.stdin) {
    proc.stdin.on('error', (err) => {
      if (proc !== engineProc || proc._intentionalStop || isQuitting) return;
      console.error('[engine] stdin error:', err);
    });
  }

  proc.on('error', (err) => {
    if (proc !== engineProc || proc._intentionalStop || isQuitting) return;
    engineProc = null;
    reportEngineError(
      'Failed to Start Engine',
      'The game engine failed to start.',
      String(err && err.message ? err.message : err)
    );
  });

  proc.on('exit', (code, signal) => {
    if (proc !== engineProc) return;
    engineProc = null;
    if (proc._intentionalStop || isQuitting) return;

    const reason = signal ? `signal ${signal}` : `exit code ${code}`;
    const detail = stderrChunks.trim()
      ? `Process exited (${reason}).\n${stderrChunks.trim()}`
      : `Process exited unexpectedly (${reason}).`;
    reportEngineError(
      'Engine Disconnected',
      'The game engine stopped unexpectedly. Click Restart to try again.',
      detail
    );
  });

  sendToRenderer('engine:ready', { binaryPath, dataDir });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 740,
    minWidth: 720,
    minHeight: 600,
    backgroundColor: '#070b12',
    title: 'Reader',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC handlers
ipcMain.handle('engine:status', () => engineState);
ipcMain.handle('app:is-packaged', () => app.isPackaged);

ipcMain.on('engine:send', (_event, cmd) => {
  if (!cmd || typeof cmd !== 'object') return;
  if (!engineProc || !engineProc.stdin || engineProc.stdin.destroyed || !engineProc.stdin.writable) {
    reportEngineError(
      'Engine Not Running',
      'The game engine is not currently running. Click Restart to reconnect.',
      ''
    );
    return;
  }
  if (cmd.cmd === 'quit') {
    engineProc._intentionalStop = true;
  }
  try {
    engineProc.stdin.write(JSON.stringify(cmd) + '\n');
  } catch (err) {
    reportEngineError(
      'Engine Communication Error',
      'Could not send command to the game engine.',
      String(err && err.message ? err.message : err)
    );
  }
});

ipcMain.on('engine:restart', () => {
  startEngine();
});

ipcMain.on('app:exit', () => {
  isQuitting = true;
  stopEngine();
  app.quit();
});

app.whenReady().then(() => {
  startEngine();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  stopEngine();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
