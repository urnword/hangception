'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { app, BrowserWindow, Menu, ipcMain, screen } = require('electron');

const APP_NAME = 'Hangception';
const MIN_WINDOW_WIDTH = 960;
const MIN_WINDOW_HEIGHT = 560;
const DEFAULT_WINDOW_WIDTH = 1080;
const DEFAULT_WINDOW_HEIGHT = 720;

const IS_WIN = process.platform === 'win32';
const ENGINE_EXE = IS_WIN ? 'game.exe' : 'game';
const ALT_ENGINE_EXE = IS_WIN ? 'engine.exe' : 'engine';

// Dev-mode search paths (used when !app.isPackaged).
// Packaged builds always resolve from path.join(process.resourcesPath, 'engine').
const DEV_ENGINE_CONFIG = {
  binaryCandidates: [
    path.resolve(__dirname, '..', 'engine', 'build', ENGINE_EXE),
    path.resolve(__dirname, '..', 'engine', 'build', 'Release', ENGINE_EXE),
    path.resolve(__dirname, '..', 'engine', 'build', 'Debug', ENGINE_EXE),
    path.resolve(__dirname, '..', 'engine', 'build', ALT_ENGINE_EXE),
    path.resolve(__dirname, '..', 'build', ENGINE_EXE),
    path.resolve(__dirname, '..', 'build', 'Release', ENGINE_EXE),
    path.resolve(__dirname, '..', 'build', 'Debug', ENGINE_EXE),
    path.resolve(__dirname, '..', ENGINE_EXE),
    path.resolve(__dirname, 'resources', 'engine', ENGINE_EXE),
  ],
  dataDirCandidates: [
    path.resolve(__dirname, '..', 'engine', 'data'),
    path.resolve(__dirname, '..', 'data'),
    path.resolve(__dirname, 'resources', 'engine', 'data'),
  ],
};

// Enforce a single running instance before spawning the engine or creating any window.
app.setName(APP_NAME);
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let engineProc = null;
let isQuitting = false;
let engineState = { status: 'stopped', error: null };
let saveBoundsTimer = null;
let lastNormalBounds = null;

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function isBoundsVisibleOnAnyDisplay(bounds) {
  const displays = screen.getAllDisplays();
  if (!displays || displays.length === 0) return true;
  const minOverlap = 80;
  for (const d of displays) {
    const wa = d.workArea;
    const overlapX =
      Math.min(bounds.x + bounds.width, wa.x + wa.width) - Math.max(bounds.x, wa.x);
    const overlapY =
      Math.min(bounds.y + bounds.height, wa.y + wa.height) - Math.max(bounds.y, wa.y);
    if (overlapX >= minOverlap && overlapY >= minOverlap) return true;
  }
  return false;
}

function loadWindowState() {
  const fallback = {
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT,
    x: undefined,
    y: undefined,
    isMaximized: false,
    isFullScreen: false,
  };

  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;

    const width = Number.isFinite(parsed.width)
      ? Math.max(MIN_WINDOW_WIDTH, Math.round(parsed.width))
      : fallback.width;
    const height = Number.isFinite(parsed.height)
      ? Math.max(MIN_WINDOW_HEIGHT, Math.round(parsed.height))
      : fallback.height;

    let x;
    let y;
    if (Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      const candidate = { x: Math.round(parsed.x), y: Math.round(parsed.y), width, height };
      if (isBoundsVisibleOnAnyDisplay(candidate)) {
        x = candidate.x;
        y = candidate.y;
      }
    }

    return {
      width,
      height,
      x,
      y,
      isMaximized: Boolean(parsed.isMaximized),
      isFullScreen: Boolean(parsed.isFullScreen),
    };
  } catch (_) {
    return fallback;
  }
}

function saveWindowStateNow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const isFullScreen = mainWindow.isFullScreen();
    const isMaximized = mainWindow.isMaximized();
    if (!isFullScreen && !isMaximized) {
      lastNormalBounds = mainWindow.getBounds();
    }
    const bounds = lastNormalBounds || mainWindow.getBounds();
    const payload = {
      width: Math.max(MIN_WINDOW_WIDTH, bounds.width),
      height: Math.max(MIN_WINDOW_HEIGHT, bounds.height),
      x: bounds.x,
      y: bounds.y,
      isMaximized,
      isFullScreen,
    };
    const filePath = getWindowStatePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  } catch (_) {
    // ignore persistence errors
  }
}

function scheduleSaveWindowState() {
  if (saveBoundsTimer !== null) clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    saveBoundsTimer = null;
    saveWindowStateNow();
  }, 250);
}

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

function resolveEnginePaths() {
  if (app.isPackaged) {
    const engineDir = path.join(process.resourcesPath, 'engine');
    const expectedBinary = path.join(engineDir, ENGINE_EXE);
    const expectedDataDir = path.join(engineDir, 'data');
    return {
      expectedBinary,
      binaryCandidates: [expectedBinary, path.join(engineDir, ALT_ENGINE_EXE)],
      dataDirCandidates: [expectedDataDir],
      expectedDataDir,
    };
  }

  return {
    expectedBinary: DEV_ENGINE_CONFIG.binaryCandidates[0],
    binaryCandidates: DEV_ENGINE_CONFIG.binaryCandidates,
    dataDirCandidates: DEV_ENGINE_CONFIG.dataDirCandidates,
    expectedDataDir: DEV_ENGINE_CONFIG.dataDirCandidates[0],
  };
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

function killProcNow(proc) {
  if (!proc) return;
  try {
    if (proc.exitCode === null && proc.signalCode === null) {
      proc.kill(IS_WIN ? undefined : 'SIGKILL');
    }
  } catch (_) {
    // ignore if already exited
  }
}

function stopEngine(immediate) {
  if (!engineProc) return;
  const proc = engineProc;
  engineProc = null;
  proc._intentionalStop = true;

  if (immediate) {
    killProcNow(proc);
    return;
  }

  try {
    if (proc.stdin && !proc.stdin.destroyed && proc.stdin.writable) {
      proc.stdin.write('{"cmd":"quit"}\n');
      proc.stdin.end();
    }
  } catch (_) {
    // ignore broken pipe during shutdown
  }

  const timer = setTimeout(() => {
    killProcNow(proc);
  }, 400);
  if (typeof timer.unref === 'function') timer.unref();
}

function startEngine() {
  stopEngine(false);

  const resolved = resolveEnginePaths();
  const binaryPath = firstExistingFile(resolved.binaryCandidates);
  if (!binaryPath) {
    const msg = app.isPackaged
      ? `The bundled game engine was not found at:\n${resolved.expectedBinary}`
      : 'Could not find the C++ game engine binary. Build the engine first, then click Restart.';
    reportEngineError(
      'Engine Binary Not Found',
      msg,
      `Expected path:\n${resolved.expectedBinary}\n\nLooked in:\n${resolved.binaryCandidates.join('\n')}`
    );
    return;
  }

  const dataDir = firstExistingDir(resolved.dataDirCandidates) ||
    (app.isPackaged ? resolved.expectedDataDir : null);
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
      `Could not launch the game engine at:\n${binaryPath}`,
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
      `Could not start the game engine at:\n${binaryPath}`,
      String(err && err.message ? err.message : err)
    );
  });

  proc.on('exit', (code, signal) => {
    if (proc !== engineProc) return;
    engineProc = null;
    if (proc._intentionalStop || isQuitting) return;

    const reason = signal ? `signal ${signal}` : `exit code ${code}`;
    const detail = stderrChunks.trim()
      ? `Binary: ${binaryPath}\nProcess exited (${reason}).\n${stderrChunks.trim()}`
      : `Binary: ${binaryPath}\nProcess exited unexpectedly (${reason}).`;
    reportEngineError(
      'Engine Disconnected',
      'The game engine stopped unexpectedly. Click Restart to try again.',
      detail
    );
  });

  sendToRenderer('engine:ready', { binaryPath, dataDir });
}

function createWindow() {
  const saved = loadWindowState();
  lastNormalBounds = {
    width: saved.width,
    height: saved.height,
    x: saved.x,
    y: saved.y,
  };

  const iconPath = path.join(__dirname, 'assets', 'icons', IS_WIN ? 'icon.ico' : 'icon.png');
  const windowOpts = {
    width: saved.width,
    height: saved.height,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    backgroundColor: '#070b12',
    title: APP_NAME,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  };

  if (fs.existsSync(iconPath)) {
    windowOpts.icon = iconPath;
  }

  if (typeof saved.x === 'number' && typeof saved.y === 'number') {
    windowOpts.x = saved.x;
    windowOpts.y = saved.y;
  }

  mainWindow = new BrowserWindow(windowOpts);

  if (saved.isFullScreen) {
    mainWindow.setFullScreen(true);
  } else if (saved.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    if (input.key === 'F11') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
      return;
    }

    // Block DevTools shortcuts in packaged builds
    if (app.isPackaged) {
      const lower = String(input.key || '').toLowerCase();
      const isDevToolsShortcut =
        input.key === 'F12' ||
        ((input.control || input.meta) && input.shift && (lower === 'i' || lower === 'j')) ||
        (input.meta && input.alt && (lower === 'i' || lower === 'j'));
      if (isDevToolsShortcut) {
        event.preventDefault();
      }
    }
  });

  mainWindow.webContents.on('render-process-gone', () => {
    stopEngine(true);
  });

  const trackBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isMaximized() && !mainWindow.isFullScreen()) {
      lastNormalBounds = mainWindow.getBounds();
    }
    scheduleSaveWindowState();
  };

  mainWindow.on('resize', trackBounds);
  mainWindow.on('move', trackBounds);
  mainWindow.on('maximize', scheduleSaveWindowState);
  mainWindow.on('unmaximize', scheduleSaveWindowState);
  mainWindow.on('enter-full-screen', scheduleSaveWindowState);
  mainWindow.on('leave-full-screen', scheduleSaveWindowState);
  mainWindow.on('close', () => {
    if (saveBoundsTimer !== null) {
      clearTimeout(saveBoundsTimer);
      saveBoundsTimer = null;
    }
    saveWindowStateNow();
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC handlers
function discoverAudioOverrides() {
  const sfxNames = ['tick', 'guess', 'win', 'lose'];
  const sfxExts = ['.ogg', '.mp3', '.wav'];
  const musicExts = ['.ogg', '.mp3'];
  const sfxDir = path.join(__dirname, 'assets', 'sfx');
  const musicDir = path.join(__dirname, 'assets', 'music');

  const result = { sfx: {}, ambient: null };

  for (const name of sfxNames) {
    for (const ext of sfxExts) {
      const candidate = path.join(sfxDir, `${name}${ext}`);
      try {
        if (fs.statSync(candidate).isFile()) {
          result.sfx[name] = `../assets/sfx/${name}${ext}`;
          break;
        }
      } catch (_) {
        // file not present — fall back to synth
      }
    }
  }

  for (const ext of musicExts) {
    const candidate = path.join(musicDir, `ambient${ext}`);
    try {
      if (fs.statSync(candidate).isFile()) {
        result.ambient = `../assets/music/ambient${ext}`;
        break;
      }
    } catch (_) {
      // file not present — fall back to synth
    }
  }

  return result;
}

ipcMain.handle('engine:status', () => engineState);
ipcMain.handle('app:is-packaged', () => app.isPackaged);
ipcMain.handle('audio:overrides', () => discoverAudioOverrides());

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
  stopEngine(false);
  app.quit();
});

if (typeof app.setAboutPanelOptions === 'function') {
  app.setAboutPanelOptions({
    applicationName: APP_NAME,
    applicationVersion: app.getVersion(),
    copyright: `${APP_NAME} — Reverse Hangman`,
  });
}

app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

app.whenReady().then(() => {
  if (app.isPackaged) {
    Menu.setApplicationMenu(null);
  }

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
  stopEngine(false);
});

app.on('will-quit', () => {
  isQuitting = true;
  stopEngine(true);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    isQuitting = true;
    stopEngine(false);
    app.quit();
  }
});

// Ensure child engine process is terminated even on signals or uncaught crashes
process.on('exit', () => {
  stopEngine(true);
});

process.on('SIGINT', () => {
  isQuitting = true;
  stopEngine(true);
  app.quit();
});

process.on('SIGTERM', () => {
  isQuitting = true;
  stopEngine(true);
  app.quit();
});

process.on('uncaughtException', (err) => {
  console.error('[main] Uncaught exception:', err);
  isQuitting = true;
  stopEngine(true);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('[main] Unhandled rejection:', reason);
});
