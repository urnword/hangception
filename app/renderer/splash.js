'use strict';

(function () {
  const splashEl = document.querySelector('.splash');
  const fillEl = document.getElementById('splash-fill');
  const statusEl = document.getElementById('splash-status');
  const pctEl = document.getElementById('splash-pct');

  const PROGRESS_DURATION_MS = 1320;
  const STATUS_STEPS = [
    { at: 0.0, text: 'INITIALIZING CORE...', ready: false },
    { at: 0.32, text: 'LOADING DICTIONARIES...', ready: false },
    { at: 0.68, text: 'SYNCING INTERFACE...', ready: false },
    { at: 0.96, text: 'READY', ready: true },
  ];

  const startTime = performance.now();
  let lastStatusIndex = -1;
  let rafId = null;
  let exiting = false;

  function setStatus(step) {
    if (!statusEl) return;
    statusEl.textContent = step.text;
    statusEl.classList.toggle('is-ready', Boolean(step.ready));
  }

  function renderProgress(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    // Smooth ease-out curve so progress builds briskly and settles cleanly at 100%
    const eased = 1 - Math.pow(1 - clamped, 2.2);
    const pct = Math.round(eased * 100);

    if (fillEl) fillEl.style.width = `${(eased * 100).toFixed(2)}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;

    let activeIndex = 0;
    for (let i = 0; i < STATUS_STEPS.length; i++) {
      if (eased >= STATUS_STEPS[i].at) activeIndex = i;
    }
    if (activeIndex !== lastStatusIndex) {
      lastStatusIndex = activeIndex;
      setStatus(STATUS_STEPS[activeIndex]);
    }
  }

  function tick(now) {
    if (exiting) return;
    const ratio = (now - startTime) / PROGRESS_DURATION_MS;
    renderProgress(ratio);
    if (ratio < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  renderProgress(0);
  rafId = requestAnimationFrame(tick);

  window.addEventListener('splash:exit', () => {
    if (exiting) return;
    exiting = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    renderProgress(1);
    if (splashEl) {
      splashEl.classList.add('is-exiting');
    }
  });
})();
