'use strict';

// Madame Orb crystal ball SVG builder & expression/crack controller (Phase 2).
// Renders layered SVG groups so eyes, eyebrows, mouth, sweat drop, fog, glow, and
// hairline cracks animate independently with smooth CSS transitions (200-400 ms).
(function () {
  const EXPRESSIONS = [
    'thinking',
    'curious',
    'confident',
    'nervous',
    'guessing',
    'triumph',
    'shocked',
    'confused',
  ];

  let currentExpression = 'curious';
  let currentCracks = 0;
  let currentShattered = false;
  let currentShudder = false;
  let instanceCounter = 0;
  const instances = [];

  function buildBallMarkup(uid) {
    const clipId = `orb-clip-${uid}`;
    const auraTealId = `orb-aura-teal-${uid}`;
    const auraGoldId = `orb-aura-gold-${uid}`;
    const auraNervousId = `orb-aura-nervous-${uid}`;
    const glassId = `orb-glass-${uid}`;
    const goldGradId = `orb-gold-${uid}`;
    const goldDarkId = `orb-gold-dark-${uid}`;

    return `
      <svg class="crystal-ball" viewBox="0 0 260 275" role="img"
           aria-label="Madame Orb crystal ball"
           data-expression="${currentExpression}"
           data-cracks="${currentCracks}"
           data-shattered="${currentShattered ? 'true' : 'false'}"
           data-shudder="${currentShudder ? 'true' : 'false'}">
        <defs>
          <clipPath id="${clipId}">
            <circle cx="130" cy="114" r="79" />
          </clipPath>

          <radialGradient id="${auraTealId}" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stop-color="#7be0d6" stop-opacity="0.58" />
            <stop offset="52%" stop-color="#5b3a9e" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#1b1035" stop-opacity="0" />
          </radialGradient>

          <radialGradient id="${auraGoldId}" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stop-color="#f2c14e" stop-opacity="0.65" />
            <stop offset="50%" stop-color="#f2c14e" stop-opacity="0.24" />
            <stop offset="100%" stop-color="#1b1035" stop-opacity="0" />
          </radialGradient>

          <radialGradient id="${auraNervousId}" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stop-color="#e48fb9" stop-opacity="0.55" />
            <stop offset="52%" stop-color="#5b3a9e" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#1b1035" stop-opacity="0" />
          </radialGradient>

          <radialGradient id="${glassId}" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#b4f2ec" stop-opacity="0.9" />
            <stop offset="22%" stop-color="#60b5be" stop-opacity="0.92" />
            <stop offset="58%" stop-color="#4e308b" stop-opacity="0.97" />
            <stop offset="88%" stop-color="#281452" stop-opacity="1" />
            <stop offset="100%" stop-color="#170c2e" stop-opacity="1" />
          </radialGradient>

          <linearGradient id="${goldGradId}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#b9831e" />
            <stop offset="28%" stop-color="#f2c14e" />
            <stop offset="52%" stop-color="#ffe599" />
            <stop offset="76%" stop-color="#f2c14e" />
            <stop offset="100%" stop-color="#9e6d15" />
          </linearGradient>

          <linearGradient id="${goldDarkId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#d89e2e" />
            <stop offset="100%" stop-color="#7c520d" />
          </linearGradient>
        </defs>

        <!-- Layer 1: Pulsing ambient aura (color cross-fades by expression) -->
        <g class="orb-aura">
          <circle class="orb-aura__layer orb-aura__teal" cx="130" cy="114" r="112" fill="url(#${auraTealId})" />
          <circle class="orb-aura__layer orb-aura__gold" cx="130" cy="114" r="114" fill="url(#${auraGoldId})" />
          <circle class="orb-aura__layer orb-aura__nervous" cx="130" cy="114" r="112" fill="url(#${auraNervousId})" />
        </g>

        <!-- Gold burst ring for win triumph -->
        <circle class="orb-gold-burst" cx="130" cy="114" r="84" fill="none"
                stroke="#f2c14e" stroke-width="6" />

        <!-- Layer 2: Gold stand back cradle -->
        <g class="orb-stand-back">
          <path d="M78 196 C78 176, 182 176, 182 196 L174 214 L86 214 Z" fill="url(#${goldDarkId})" />
        </g>

        <!-- Layer 3: Gently bobbing crystal sphere + internal fog, face & cracks -->
        <g class="orb-bob">
          <g class="orb-pulse-shell">
            <!-- Base glass body -->
            <circle class="orb-sphere-base" cx="130" cy="114" r="82" fill="url(#${glassId})"
                    stroke="#7be0d6" stroke-opacity="0.5" stroke-width="2" />

            <!-- Mood tint overlays inside glass (smooth opacity cross-fade) -->
            <circle class="orb-tint orb-tint--gold" cx="130" cy="114" r="80" fill="#f2c14e" />
            <circle class="orb-tint orb-tint--nervous" cx="130" cy="114" r="80" fill="#d96b9d" />
            <circle class="orb-tint orb-tint--guessing" cx="130" cy="114" r="80" fill="#7be0d6" />

            <!-- Interior clipped to glass sphere -->
            <g clip-path="url(#${clipId})">
              <!-- Swirling fog layers -->
              <g class="orb-fog">
                <g class="orb-fog__ribbon orb-fog__ribbon--1">
                  <path d="M36 128 Q84 96, 134 124 T224 108" fill="none"
                        stroke="#fff3d6" stroke-opacity="0.18" stroke-width="14" stroke-linecap="round" />
                </g>
                <g class="orb-fog__ribbon orb-fog__ribbon--2">
                  <path d="M44 152 Q102 126, 158 148 T226 134" fill="none"
                        stroke="#7be0d6" stroke-opacity="0.24" stroke-width="10" stroke-linecap="round" />
                </g>
                <g class="orb-fog__ribbon orb-fog__ribbon--3">
                  <path d="M52 84 Q108 64, 166 86 T220 74" fill="none"
                        stroke="#fff3d6" stroke-opacity="0.12" stroke-width="8" stroke-linecap="round" />
                </g>
              </g>

              <!-- FACE: independent layered SVG groups -->
              <g class="orb-face">
                <!-- Eyebrows (left & right transform independently) -->
                <g class="face-eyebrows">
                  <g class="brow brow--left">
                    <path d="M84 86 Q99 78, 114 85" fill="none"
                          stroke="#fff3d6" stroke-width="4.5" stroke-linecap="round" />
                  </g>
                  <g class="brow brow--right">
                    <path d="M146 85 Q161 78, 176 86" fill="none"
                          stroke="#fff3d6" stroke-width="4.5" stroke-linecap="round" />
                  </g>
                </g>

                <!-- Eyes -->
                <g class="face-eyes">
                  <!-- Standard expressive eyes (widen, narrow, glance sideways) -->
                  <g class="eyes-set eyes-set--normal">
                    <g class="eye eye--left">
                      <ellipse class="eye-sclera" cx="100" cy="108" rx="14" ry="15" fill="#fff3d6" />
                      <g class="eye-pupil">
                        <circle cx="100" cy="108" r="7.5" fill="#1b1035" />
                        <circle cx="102.5" cy="105" r="2.6" fill="#7be0d6" />
                        <circle cx="97" cy="111.5" r="1.3" fill="#ffffff" fill-opacity="0.85" />
                      </g>
                    </g>
                    <g class="eye eye--right">
                      <ellipse class="eye-sclera" cx="160" cy="108" rx="14" ry="15" fill="#fff3d6" />
                      <g class="eye-pupil">
                        <circle cx="160" cy="108" r="7.5" fill="#1b1035" />
                        <circle cx="162.5" cy="105" r="2.6" fill="#7be0d6" />
                        <circle cx="157" cy="111.5" r="1.3" fill="#ffffff" fill-opacity="0.85" />
                      </g>
                    </g>
                  </g>

                  <!-- Happy crescent eyes (triumph) -->
                  <g class="eyes-set eyes-set--happy">
                    <path d="M85 111 Q100 94, 115 111" fill="none"
                          stroke="#fff3d6" stroke-width="5.5" stroke-linecap="round" />
                    <path d="M145 111 Q160 94, 175 111" fill="none"
                          stroke="#fff3d6" stroke-width="5.5" stroke-linecap="round" />
                  </g>

                  <!-- Spiral eyes (confused) -->
                  <g class="eyes-set eyes-set--spiral">
                    <g class="spiral spiral--left">
                      <path d="M100 108 m0 0 a2 2 0 1 1 2 -2 a5 5 0 1 1 -5 5 a8.5 8.5 0 1 1 9 -9 a12 12 0 1 1 -13 11"
                            fill="none" stroke="#fff3d6" stroke-width="3" stroke-linecap="round" />
                    </g>
                    <g class="spiral spiral--right">
                      <path d="M160 108 m0 0 a2 2 0 1 1 2 -2 a5 5 0 1 1 -5 5 a8.5 8.5 0 1 1 9 -9 a12 12 0 1 1 -13 11"
                            fill="none" stroke="#fff3d6" stroke-width="3" stroke-linecap="round" />
                    </g>
                  </g>
                </g>

                <!-- Mouth (cross-faded variants per expression) -->
                <g class="face-mouth">
                  <g class="mouth-variant mouth--curious">
                    <path d="M118 140 Q130 148, 142 140" fill="none"
                          stroke="#fff3d6" stroke-width="4" stroke-linecap="round" />
                  </g>
                  <g class="mouth-variant mouth--thinking">
                    <path d="M120 142 Q128 139, 136 143 Q141 145, 145 141" fill="none"
                          stroke="#fff3d6" stroke-width="3.8" stroke-linecap="round" />
                  </g>
                  <g class="mouth-variant mouth--confident">
                    <path d="M114 142 Q132 150, 149 135" fill="none"
                          stroke="#fff3d6" stroke-width="4.2" stroke-linecap="round" />
                  </g>
                  <g class="mouth-variant mouth--nervous">
                    <path d="M112 144 Q118 139, 124 144 T136 144 T148 144" fill="none"
                          stroke="#fff3d6" stroke-width="3.8" stroke-linecap="round" />
                  </g>
                  <g class="mouth-variant mouth--guessing">
                    <path d="M115 140 Q130 146, 145 140" fill="none"
                          stroke="#f2c14e" stroke-width="4.5" stroke-linecap="round" />
                  </g>
                  <g class="mouth-variant mouth--triumph">
                    <path d="M108 135 Q130 158, 152 135 Z" fill="#fff3d6" fill-opacity="0.22"
                          stroke="#fff3d6" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" />
                  </g>
                  <g class="mouth-variant mouth--shocked">
                    <ellipse cx="130" cy="145" rx="10" ry="13" fill="#1b1035" fill-opacity="0.7"
                             stroke="#fff3d6" stroke-width="3.8" />
                  </g>
                  <g class="mouth-variant mouth--confused">
                    <path d="M114 146 Q122 136, 130 144 Q138 152, 146 140" fill="none"
                          stroke="#fff3d6" stroke-width="4" stroke-linecap="round" />
                  </g>
                </g>

                <!-- Sweat drop (nervous) -->
                <g class="face-sweat">
                  <g class="sweat-drop">
                    <path d="M183 78 C183 78, 192 92, 192 98 A9 9 0 0 1 174 98 C174 92, 183 78, 183 78 Z"
                          fill="#7be0d6" stroke="#fff3d6" stroke-width="1.6" />
                    <ellipse cx="180" cy="95" rx="2.2" ry="3.5" fill="#ffffff" fill-opacity="0.75" />
                  </g>
                </g>
              </g>

              <!-- Hairline cracks (levels 1..3 for attemptsLeft <= 3, level 4 for lost/shocked) -->
              <g class="orb-cracks" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <g class="crack crack--1">
                  <path class="crack-shadow" d="M62 72 L78 86 L74 98 L87 107" />
                  <path class="crack-line"   d="M62 72 L78 86 L74 98 L87 107" />
                  <path class="crack-line crack-line--twig" d="M78 86 L89 83" />
                </g>

                <g class="crack crack--2">
                  <path class="crack-shadow" d="M196 82 L178 96 L184 112 L169 124" />
                  <path class="crack-line"   d="M196 82 L178 96 L184 112 L169 124" />
                  <path class="crack-line crack-line--twig" d="M178 96 L168 92" />
                </g>

                <g class="crack crack--3">
                  <path class="crack-shadow" d="M126 36 L133 56 L122 70 L131 82" />
                  <path class="crack-line"   d="M126 36 L133 56 L122 70 L131 82" />
                  <path class="crack-line crack-line--twig" d="M133 56 L146 61" />
                </g>

                <g class="crack crack--4">
                  <path class="crack-shadow" d="M87 107 L106 122 L98 144 L112 166" />
                  <path class="crack-line"   d="M87 107 L106 122 L98 144 L112 166" />
                  <path class="crack-shadow" d="M169 124 L152 138 L162 158 L148 182" />
                  <path class="crack-line"   d="M169 124 L152 138 L162 158 L148 182" />
                  <path class="crack-line crack-line--twig" d="M106 122 L128 128 L152 138" />
                </g>
              </g>
            </g>

            <!-- Specular glass highlights over interior -->
            <g class="orb-glass-highlights" pointer-events="none">
              <ellipse cx="97" cy="74" rx="22" ry="11" transform="rotate(-32 97 74)"
                       fill="#ffffff" fill-opacity="0.32" />
              <circle cx="82" cy="95" r="4.5" fill="#ffffff" fill-opacity="0.38" />
              <path d="M172 162 A64 64 0 0 1 88 164" fill="none"
                    stroke="#f2c14e" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round" />
            </g>
          </g>
        </g>

        <!-- Layer 3b: Glass shatter shards (fly outward on lose animation) -->
        <g class="orb-shards" pointer-events="none">
          <polygon class="orb-shard orb-shard--1" points="130,32 168,46 146,88 118,74"
                   fill="url(#${glassId})" stroke="#fff3d6" stroke-opacity="0.7" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--2" points="168,46 206,82 174,114 146,88"
                   fill="url(#${glassId})" stroke="#7be0d6" stroke-opacity="0.75" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--3" points="206,82 210,136 168,144 174,114"
                   fill="url(#${glassId})" stroke="#fff3d6" stroke-opacity="0.65" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--4" points="210,136 176,184 142,162 168,144"
                   fill="url(#${glassId})" stroke="#7be0d6" stroke-opacity="0.7" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--5" points="176,184 126,196 118,154 142,162"
                   fill="url(#${glassId})" stroke="#f2c14e" stroke-opacity="0.65" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--6" points="126,196 76,178 96,144 118,154"
                   fill="url(#${glassId})" stroke="#fff3d6" stroke-opacity="0.65" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--7" points="76,178 48,128 88,118 96,144"
                   fill="url(#${glassId})" stroke="#7be0d6" stroke-opacity="0.75" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--8" points="48,128 66,68 102,88 88,118"
                   fill="url(#${glassId})" stroke="#fff3d6" stroke-opacity="0.7" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--9" points="66,68 130,32 118,74 102,88"
                   fill="url(#${glassId})" stroke="#7be0d6" stroke-opacity="0.75" stroke-width="1.4" />
          <polygon class="orb-shard orb-shard--10" points="102,88 146,88 168,144 118,154 88,118"
                   fill="url(#${glassId})" stroke="#fff3d6" stroke-opacity="0.7" stroke-width="1.4" />
        </g>

        <!-- Layer 4: Ornate gold pedestal stand -->
        <g class="orb-stand-front">
          <path d="M72 188 Q130 212, 188 188 Q182 208, 162 216 L98 216 Q78 208, 72 188 Z"
                fill="url(#${goldGradId})" stroke="#7c520d" stroke-width="1.5" />
          <rect x="96" y="214" width="68" height="12" rx="6"
                fill="url(#${goldDarkId})" stroke="#f2c14e" stroke-opacity="0.6" stroke-width="1" />
          <path d="M84 226 L176 226 L192 246 L68 246 Z"
                fill="url(#${goldGradId})" stroke="#7c520d" stroke-width="1.5" />
          <rect x="58" y="246" width="144" height="14" rx="7"
                fill="url(#${goldGradId})" stroke="#7c520d" stroke-width="1.5" />
          <circle class="orb-stand-gem" cx="130" cy="207" r="6"
                  fill="#7be0d6" stroke="#fff3d6" stroke-width="1.5" />
        </g>
      </svg>
    `;
  }

  function mount(container) {
    if (!container) return null;
    instanceCounter += 1;
    container.innerHTML = buildBallMarkup(instanceCounter);
    const svg = container.querySelector('svg.crystal-ball');
    if (svg) {
      svg.setAttribute('data-expression', currentExpression);
      svg.setAttribute('data-cracks', String(currentCracks));
      svg.setAttribute('data-shattered', currentShattered ? 'true' : 'false');
      svg.setAttribute('data-shudder', currentShudder ? 'true' : 'false');
      instances.push(svg);
    }
    return svg;
  }

  function mountAll() {
    const slots = document.querySelectorAll('[data-ball-slot]');
    for (const slot of slots) {
      if (!slot.querySelector('svg.crystal-ball')) {
        mount(slot);
      }
    }
  }

  function setExpression(name) {
    if (!EXPRESSIONS.includes(name)) return false;
    currentExpression = name;
    for (const svg of instances) {
      svg.setAttribute('data-expression', name);
      svg.setAttribute('aria-label', `Madame Orb crystal ball looking ${name}`);
    }
    return true;
  }

  function getExpression() {
    return currentExpression;
  }

  function setCracks(level) {
    const clamped = Math.max(0, Math.min(4, Math.floor(Number(level) || 0)));
    currentCracks = clamped;
    for (const svg of instances) {
      svg.setAttribute('data-cracks', String(clamped));
    }
    return clamped;
  }

  function getCracks() {
    return currentCracks;
  }

  function setShudder(active) {
    currentShudder = Boolean(active);
    for (const svg of instances) {
      svg.setAttribute('data-shudder', currentShudder ? 'true' : 'false');
    }
  }

  function setShattered(shattered) {
    currentShattered = Boolean(shattered);
    if (currentShattered) currentShudder = false;
    for (const svg of instances) {
      svg.setAttribute('data-shudder', currentShudder ? 'true' : 'false');
      svg.setAttribute('data-shattered', currentShattered ? 'true' : 'false');
    }
  }

  function isShattered() {
    return currentShattered;
  }

  function triggerGoldBurst() {
    for (const svg of instances) {
      svg.classList.remove('is-gold-burst');
      void svg.getBoundingClientRect();
      svg.classList.add('is-gold-burst');
    }
  }

  function clearGoldBurst() {
    for (const svg of instances) {
      svg.classList.remove('is-gold-burst');
    }
  }

  function reset() {
    clearGoldBurst();
    setShudder(false);
    setShattered(false);
    setCracks(0);
    setExpression('curious');
  }

  function getActiveBallCenter() {
    const activeSvg = document.querySelector('.screen.active svg.crystal-ball');
    if (activeSvg) {
      const rect = activeSvg.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.42,
        };
      }
    }
    return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.36 };
  }

  window.MadameBall = {
    EXPRESSIONS,
    mount,
    mountAll,
    setExpression,
    getExpression,
    setCracks,
    getCracks,
    setShudder,
    setShattered,
    isShattered,
    triggerGoldBurst,
    clearGoldBurst,
    reset,
    getActiveBallCenter,
  };

  window.setExpression = setExpression;
})();
