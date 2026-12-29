(() => {
  'use strict';

  // Logical coordinate system (aspect 5:3)
  const WORLD_W = 1000;
  const WORLD_H = 600;
  const GRAVITY = 560;
  const SUBSTEPS = 6;
  const MIN_STRING_LEN = 32;
  const MAX_STRING_LEN = 320;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // HUD elements
  const levelBadge = document.getElementById('levelBadge');
  const stringsLeftEl = document.getElementById('stringsLeft');
  const nodesCountEl = document.getElementById('nodesCount');
  const nodesPill = document.getElementById('nodesPill');
  const hintBar = document.getElementById('hintBar');
  const levelStrip = document.getElementById('levelStrip');

  const btnMenu = document.getElementById('btnMenu');
  const btnPause = document.getElementById('btnPause');
  const btnLaunch = document.getElementById('btnLaunch');
  const btnSpinFlywheel = document.getElementById('btnSpinFlywheel');
  const btnResetBridge = document.getElementById('btnResetBridge');
  const btnNextHud = document.getElementById('btnNextHud');
  const btnUndo = document.getElementById('btnUndo');
  const btnClear = document.getElementById('btnClear');
  const btnReset = document.getElementById('btnReset');
  const btnMusicHud = document.getElementById('btnMusicHud');
  const btnSound = document.getElementById('btnSound');

  const overlay = document.getElementById('overlay');
  const overlayEyebrow = document.getElementById('overlayEyebrow');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayDesc = document.getElementById('overlayDesc');
  const btnReplayLevel = document.getElementById('btnReplayLevel');
  const btnNextLevel = document.getElementById('btnNextLevel');

  // Main menu & modals
  const mainMenu = document.getElementById('mainMenu');
  const menuBgCanvas = document.getElementById('menuBgCanvas');
  const menuBgCtx = menuBgCanvas.getContext('2d');
  const menuPlay = document.getElementById('menuPlay');
  const menuLevels = document.getElementById('menuLevels');
  const menuInstructions = document.getElementById('menuInstructions');
  const menuSettings = document.getElementById('menuSettings');
  const menuMusic = document.getElementById('menuMusic');
  const menuSound = document.getElementById('menuSound');
  const menuExit = document.getElementById('menuExit');

  const levelsModal = document.getElementById('levelsModal');
  const levelsGrid = document.getElementById('levelsGrid');
  const closeLevelsModal = document.getElementById('closeLevelsModal');
  const instructionsModal = document.getElementById('instructionsModal');
  const closeInstructionsModal = document.getElementById('closeInstructionsModal');
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsModal = document.getElementById('closeSettingsModal');
  const toggleMusic = document.getElementById('toggleMusic');
  const toggleSound = document.getElementById('toggleSound');
  const musicVolumeInput = document.getElementById('musicVolume');
  const sfxVolumeInput = document.getElementById('sfxVolume');
  const btnResetProgress = document.getElementById('btnResetProgress');
  const exitModal = document.getElementById('exitModal');
  const closeExitModal = document.getElementById('closeExitModal');

  // Web Audio synthesizer for plucked strings, chimes & ambient music
  let audioCtx = null;
  let soundEnabled = true;
  let musicEnabled = true;
  let sfxVolume = 0.8;
  let musicVolume = 0.4;
  let musicTimer = null;
  let musicStep = 0;

  function ensureAudio() {
    if (!soundEnabled && !musicEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  const LEVEL_THEMES = [
    [196.0, 246.94, 293.66, 329.63, 392.0, 293.66, 246.94, 220.0],   // Level 1: Calm
    [174.61, 207.65, 261.63, 233.08, 174.61, 261.63, 293.66, 233.08], // Level 2: Conduit
    [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 246.94, 220.0],    // Level 3: Twin Dynamo
    [146.83, 155.56, 220.0, 146.83, 164.81, 233.08, 155.56, 146.83],  // Level 4: Suspense
    [130.81, 196.0, 261.63, 311.13, 392.0, 311.13, 261.63, 196.0],    // Level 5: Finale
  ];

  function playMusicNote() {
    if (!musicEnabled || !audioCtx || audioCtx.state !== 'running') return;
    const scale = LEVEL_THEMES[currentLevelIdx % LEVEL_THEMES.length];
    const freq = scale[musicStep % scale.length];
    musicStep++;
    const now = audioCtx.currentTime;

    // Theme melody note
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = currentLevelIdx >= 3 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07 * musicVolume, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.55);

    // Subtle hydroelectric turbine low drone
    if (musicStep % 2 === 1) {
      const hum = audioCtx.createOscillator();
      const humGain = audioCtx.createGain();
      hum.type = 'sawtooth';
      hum.frequency.setValueAtTime(55 + currentLevelIdx * 4, now);
      humGain.gain.setValueAtTime(0.0001, now);
      humGain.gain.linearRampToValueAtTime(0.014 * musicVolume, now + 0.4);
      humGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      hum.connect(humGain);
      humGain.connect(audioCtx.destination);
      hum.start(now);
      hum.stop(now + 2.45);
    }
  }

  function playVictoryMusic() {
    if (!musicEnabled && !soundEnabled) return;
    playChime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
  }

  function playDefeatMusic() {
    if (!musicEnabled && !soundEnabled) return;
    playChime([246.94, 220.0, 196.0, 146.83]);
  }

  function startMusicLoop() {
    if (musicTimer) return;
    musicTimer = setInterval(playMusicNote, 1300);
  }

  function syncAudioUI() {
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
    menuSound.textContent = soundEnabled ? '🔊 Sound: On' : '🔇 Sound: Off';
    menuSound.classList.toggle('is-off', !soundEnabled);
    menuMusic.textContent = musicEnabled ? '♪ Music: On' : '♪ Music: Off';
    menuMusic.classList.toggle('is-off', !musicEnabled);
    toggleSound.checked = soundEnabled;
    toggleMusic.checked = musicEnabled;
  }

  function playPluck(freq = 260, volume = 0.14) {
    if (!soundEnabled) return;
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 0.45);
    gain.gain.setValueAtTime(volume * sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  function playChime(freqs = [523.25, 659.25, 783.99]) {
    if (!soundEnabled) return;
    const ac = ensureAudio();
    if (!ac) return;
    freqs.forEach((f, idx) => {
      const now = ac.currentTime + idx * 0.06;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.11 * sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.6);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.62);
    });
  }

  function playHit() {
    playPluck(120, 0.1);
  }

  function playTone(freq, dur, type = 'sine', vol = 0.08) {
    if (!soundEnabled) return;
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol * sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playBridgeSlide() { playTone(210, 0.06, 'triangle', 0.06); }
  function playCoilTune() { playTone(480 * coilPower, 0.09, 'sine', 0.07); }
  function playFlywheelClick() { playTone(95 + Math.abs(flywheelOmega) * 14, 0.07, 'square', 0.035); }
  function playButtonClick() { playTone(620, 0.05, 'triangle', 0.05); }
  function playFogWarning() { playTone(185, 0.45, 'sine', 0.06); }

  // Crisp button click SFX across all UI buttons
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest('button')) {
      playButtonClick();
    }
  });

  // 5 Playable Levels
  const LEVELS = [
    {
      name: 'First Resonance',
      hint: 'Practice Mode (Calm · Unlimited Time): Drag the bridge divider to 1:2, adjust the brass string pegs, and press Launch!',
      maxStrings: 3,
      calm: true,
      starterStrings: [
        { x1: 120, y1: 350, x2: 330, y2: 390 },
      ],
      spawn: { x: 170, y: 120, r: 15 },
      launchVel: { x: 0, y: 0 },
      goal: { x: 810, y: 310, r: 34 },
      walls: [
        { x: 460, y: 340, w: 36, h: 260 },
        { x: 710, y: 360, w: 200, h: 22 },
      ],
      bumpers: [],
      movers: [],
      hazards: [],
      nodes: [],
    },
    {
      name: 'The Ricochet',
      hint: '90s Limit: Bank off multiple strings, watch the fading core, and counter torque spikes!',
      maxStrings: 4,
      timeLimit: 90,
      shiftingGoal: true,
      fogBoost: true,
      starterStrings: [
        { x1: 110, y1: 300, x2: 280, y2: 350 },
        { x1: 450, y1: 450, x2: 610, y2: 390 },
      ],
      spawn: { x: 140, y: 140, r: 15 },
      launchVel: { x: 120, y: -30 },
      goal: { x: 840, y: 450, r: 34 },
      walls: [
        { x: 390, y: 0, w: 34, h: 310 },
        { x: 640, y: 240, w: 34, h: 360 },
      ],
      bumpers: [],
      movers: [
        { x: 510, y: 150, w: 24, h: 90, axis: 'y', amp: 55, speed: 1.4, phase: 0 },
      ],
      hazards: [],
      nodes: [],
    },
    {
      name: 'Harmonic Gate',
      hint: 'Dual Assemblies: Tune the 3:4 bridge ratio, use both synchronized assemblies, and collect the Tuning Node!',
      maxStrings: 4,
      dualAssemblies: true,
      starterStrings: [
        { x1: 110, y1: 310, x2: 270, y2: 365 },
        { x1: 580, y1: 390, x2: 730, y2: 320 },
      ],
      spawn: { x: 130, y: 150, r: 15 },
      launchVel: { x: 95, y: 0 },
      goal: { x: 850, y: 190, r: 34 },
      walls: [
        { x: 490, y: 300, w: 28, h: 300 },
        { x: 760, y: 245, w: 180, h: 22 },
      ],
      bumpers: [{ x: 360, y: 480, r: 28, bounce: 1.18 }],
      movers: [
        { x: 300, y: 210, w: 22, h: 86, axis: 'y', amp: 50, speed: 1.6, phase: 0 },
        { x: 650, y: 210, w: 22, h: 86, axis: 'y', amp: 50, speed: 1.6, phase: Math.PI },
      ],
      hazards: [],
      nodes: [{ x: 520, y: 170, r: 16 }],
    },
    {
      name: 'Twin Oscillators',
      hint: '60s Limit: Dual assemblies, unstable flywheel, strong torque spikes! Tune the 4:5 ratio and thread the dampers.',
      maxStrings: 4,
      timeLimit: 60,
      dualAssemblies: true,
      fogBoost: true,
      unstableFlywheel: true,
      spikeStrength: 1.6,
      starterStrings: [
        { x1: 110, y1: 360, x2: 260, y2: 390 },
      ],
      spawn: { x: 125, y: 200, r: 15 },
      launchVel: { x: 145, y: -40 },
      goal: { x: 860, y: 220, r: 34 },
      walls: [
        { x: 240, y: 420, w: 150, h: 22 },
        { x: 770, y: 276, w: 180, h: 22 },
      ],
      bumpers: [],
      movers: [
        { x: 410, y: 180, w: 26, h: 130, axis: 'y', amp: 120, speed: 1.8, phase: 0 },
        { x: 610, y: 290, w: 26, h: 130, axis: 'y', amp: 120, speed: 1.8, phase: Math.PI },
      ],
      hazards: [],
      nodes: [{ x: 520, y: 430, r: 16 }],
    },
    {
      name: 'Grand Monochord',
      hint: 'FINALE (75s): Interconnected assemblies, powerful torque spikes! Tune the 3:5 ratio, collect both Nodes, and ring the Core!',
      maxStrings: 5,
      timeLimit: 75,
      dualAssemblies: true,
      interconnected: true,
      fogBoost: true,
      unstableFlywheel: true,
      spikeStrength: 2.0,
      starterStrings: [
        { x1: 95, y1: 280, x2: 245, y2: 330 },
        { x1: 590, y1: 420, x2: 740, y2: 360 },
      ],
      spawn: { x: 115, y: 120, r: 15 },
      launchVel: { x: 110, y: -20 },
      goal: { x: 875, y: 150, r: 34 },
      walls: [
        { x: 300, y: 0, w: 28, h: 210 },
        { x: 570, y: 280, w: 28, h: 210 },
        { x: 790, y: 205, w: 170, h: 22 },
      ],
      bumpers: [{ x: 440, y: 490, r: 28, bounce: 1.24 }],
      movers: [
        { x: 690, y: 200, w: 24, h: 110, axis: 'y', amp: 110, speed: 2.1, phase: 0.6 },
      ],
      hazards: [
        { x: 260, y: 576, w: 120, h: 24 },
        { x: 600, y: 576, w: 150, h: 24 },
      ],
      nodes: [
        { x: 220, y: 360, r: 16 },
        { x: 710, y: 430, r: 16 },
      ],
    },
  ];

  // 7 Unlockable Achievements
  const ACHIEVEMENTS = [
    { id: 'first_resonance', name: 'First Resonance', desc: 'Complete your first level.' },
    { id: 'perfect_ratio', name: 'Perfect Ratio', desc: 'Lock the bridge onto an exact harmonic ratio.' },
    { id: 'accurate_bridge', name: 'Bridge Precision', desc: 'Finish a level with the bridge accurately tuned.' },
    { id: 'sync_flywheel', name: 'Synchronized Flywheels', desc: 'Clear Level 3 with dual assemblies.' },
    { id: 'torque_master', name: 'Torque Manager', desc: 'Survive a backspin torque spike and win.' },
    { id: 'fog_survivor', name: 'Fog Survivor', desc: 'Clear a heavy-fog level (Level 2, 4, or 5).' },
    { id: 'all_cleared', name: 'Grand Monochord Master', desc: 'Complete all 5 levels.' },
  ];

  // Persistent save state (localStorage)
  const SAVE_KEY = 'dynamo_monochord_save_v1';
  let highScores = {};   // { [levelIdx]: number }
  let levelStars = {};   // { [levelIdx]: 1..3 }
  let achievements = new Set();

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.completed)) completedLevels = new Set(data.completed);
      if (data.highScores && typeof data.highScores === 'object') highScores = data.highScores;
      if (data.levelStars && typeof data.levelStars === 'object') levelStars = data.levelStars;
      if (Array.isArray(data.achievements)) achievements = new Set(data.achievements);
    } catch (_) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          completed: Array.from(completedLevels),
          highScores,
          levelStars,
          achievements: Array.from(achievements),
        })
      );
    } catch (_) {}
  }

  loadProgress();

  // Game state
  let currentLevelIdx = 0;
  let completedLevels = new Set();
  let mode = 'build'; // 'build' | 'run' | 'won' | 'lost'
  let simTime = 0;
  let ball = null;
  let strings = []; // { x1, y1, x2, y2, vib, vibPhase, glow }
  let activeNodes = [];
  let trail = [];
  let particles = [];
  let dragStart = null;
  let dragEnd = null;
  let draggingEndpoint = null; // { stringIdx, end: 1 | 2 }
  let draggingBridge = false;  // direct drag of the monochord assembly bridge divider
  let lastFrame = performance.now();
  let isPaused = false;

  // Interactive machinery controls state
  let flywheelAngle = 0;   // integrated rotational angle (rad)
  let flywheelOmega = 0.8; // angular velocity (rad/s); negative = backspin
  let flywheelSpeed = 1.0; // normalized display/multiplier
  let coilPower = 1.0;     // adjusted with [ / ] (scales bounce restitution)
  let bridgeOffset = 0;    // adjusted with Arrow keys (manual bridge nudge)
  let assemblyOffset = { x: 0, y: 0 }; // adjusted with WASD or Shift+drag
  let spikeCooldown = 7.5; // seconds until next backspin torque spike
  let spikeWarningTimer = 0; // visual warning flash duration
  let levelTimeLeft = null;  // countdown timer for timed levels

  function loadLevel(idx, keepStrings = false) {
    currentLevelIdx = idx;
    const lvl = LEVELS[idx];
    mode = 'build';
    simTime = 0;
    levelTimeLeft = lvl.timeLimit || null;
    ball = {
      x: lvl.spawn.x + assemblyOffset.x,
      y: lvl.spawn.y + assemblyOffset.y,
      r: lvl.spawn.r,
      vx: lvl.launchVel.x,
      vy: lvl.launchVel.y,
    };
    if (!keepStrings) {
      strings = (lvl.starterStrings || []).map((s) => ({
        x1: s.x1,
        y1: s.y1,
        x2: s.x2,
        y2: s.y2,
        vib: 0,
        vibPhase: 0,
        glow: 0,
      }));
      bridgeOffset = 0;
      assemblyOffset = { x: 0, y: 0 };
      ball.x = lvl.spawn.x;
      ball.y = lvl.spawn.y;
    } else {
      strings.forEach((s) => {
        s.vib = 0;
        s.glow = 0;
      });
    }
    activeNodes = lvl.nodes.map((n) => ({ ...n, collected: false }));
    trail = [];
    particles = [];
    dragStart = null;
    dragEnd = null;
    overlay.classList.add('hidden');
    updateHUD();
    renderLevelStrip();
  }

  function resetOrbOnly() {
    loadLevel(currentLevelIdx, true);
  }

  function updateHUD() {
    const lvl = LEVELS[currentLevelIdx];
    levelBadge.textContent = `Level ${currentLevelIdx + 1} / ${LEVELS.length}`;
    stringsLeftEl.textContent = String(Math.max(0, lvl.maxStrings - strings.length));
    const collected = activeNodes.filter((n) => n.collected).length;
    nodesCountEl.textContent = `${collected} / ${activeNodes.length}`;
    nodesPill.style.opacity = activeNodes.length > 0 ? '1' : '0.45';
    hintBar.innerHTML = lvl.hint;
    btnLaunch.textContent = mode === 'run' ? 'Reset' : 'Launch';
  }

  function renderLevelStrip() {
    levelStrip.innerHTML = '';
    LEVELS.forEach((_, idx) => {
      const b = document.createElement('button');
      b.className = 'lvl-btn';
      if (idx === currentLevelIdx) b.classList.add('active');
      if (completedLevels.has(idx)) b.classList.add('completed');
      b.textContent = String(idx + 1);
      b.title = `Level ${idx + 1}: ${LEVELS[idx].name}`;
      b.addEventListener('click', () => loadLevel(idx, false));
      levelStrip.appendChild(b);
    });
  }

  function spawnParticles(x, y, color, count = 12, speed = 150) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.65) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        r: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function getMoverRect(m, t) {
    const offset = Math.sin(t * m.speed + m.phase) * m.amp + bridgeOffset;
    return {
      x: m.axis === 'x' ? m.x + offset : m.x,
      y: m.axis === 'y' ? m.y + offset : m.y,
      w: m.w,
      h: m.h,
    };
  }

  // Geometry collision helpers
  function collideCircleSegment(c, x1, y1, x2, y2, restitution) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-4) return false;
    let t = ((c.x - x1) * dx + (c.y - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    const nx = c.x - cx;
    const ny = c.y - cy;
    const distSq = nx * nx + ny * ny;
    if (distSq >= c.r * c.r || distSq < 1e-8) return false;

    const dist = Math.sqrt(distSq);
    const ux = nx / dist;
    const uy = ny / dist;
    const overlap = c.r - dist;
    c.x += ux * overlap;
    c.y += uy * overlap;

    const vn = c.vx * ux + c.vy * uy;
    if (vn < 0) {
      c.vx -= (1 + restitution) * vn * ux;
      c.vy -= (1 + restitution) * vn * uy;
      return Math.abs(vn);
    }
    return 0;
  }

  function collideCircleRect(c, r, restitution = 0.78) {
    const closestX = Math.max(r.x, Math.min(c.x, r.x + r.w));
    const closestY = Math.max(r.y, Math.min(c.y, r.y + r.h));
    const dx = c.x - closestX;
    const dy = c.y - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= c.r * c.r) return false;

    const dist = Math.sqrt(distSq);
    if (dist < 1e-5) {
      c.y = r.y - c.r;
      c.vy = -Math.abs(c.vy) * restitution;
      return true;
    }
    const ux = dx / dist;
    const uy = dy / dist;
    c.x += ux * (c.r - dist);
    c.y += uy * (c.r - dist);
    const vn = c.vx * ux + c.vy * uy;
    if (vn < 0) {
      c.vx -= (1 + restitution) * vn * ux;
      c.vy -= (1 + restitution) * vn * uy;
    }
    return true;
  }

  function triggerBackspinSpike() {
    const mult = LEVELS[currentLevelIdx].spikeStrength || 1.0;
    const dir = Math.random() < 0.5 ? -1 : 1;
    flywheelOmega = Math.max(-10, Math.min(10, flywheelOmega - 6.5 * mult));
    bridgeOffset = Math.max(-120, Math.min(120, bridgeOffset + dir * (28 + Math.random() * 18) * mult));
    spikeWarningTimer = 2.0;
    playPluck(110, 0.16);
    spawnParticles(52, 76, '#f87171', 14, 150);
  }

  function triggerWin() {
    mode = 'won';
    completedLevels.add(currentLevelIdx);

    // Compute score, accuracy, reward & stars and persist bests
    const lvl = LEVELS[currentLevelIdx];
    const timeBonus = levelTimeLeft !== null ? Math.round(levelTimeLeft * 12) : 300;
    const stringBonus = Math.max(0, (lvl.maxStrings - strings.length) * 200);
    const score = 1000 + timeBonus + stringBonus;
    const earnedStars = strings.length <= Math.max(1, lvl.maxStrings - 1) ? 3 : 2;
    const accuracy = Math.min(100, Math.round(72 + (lvl.maxStrings - strings.length) * 14));
    const reward = earnedStars === 3 ? 'Golden Resonator Badge' : 'Brass Tuning Emblem';
    highScores[currentLevelIdx] = Math.max(highScores[currentLevelIdx] || 0, score);
    levelStars[currentLevelIdx] = Math.max(levelStars[currentLevelIdx] || 0, earnedStars);

    // Unlock relevant achievements out of the 7 total
    const ratioTargets = [0.5, 0.667, 0.75, 0.8, 0.6];
    const currentRatio = Math.max(0.15, Math.min(0.9, 0.5 + bridgeOffset / 240));
    const ratioLocked = Math.abs(currentRatio - ratioTargets[currentLevelIdx % ratioTargets.length]) <= 0.04;

    achievements.add('first_resonance');
    if (ratioLocked) {
      achievements.add('perfect_ratio');
      achievements.add('accurate_bridge');
    }
    if (currentLevelIdx === 2) achievements.add('sync_flywheel');
    if (!lvl.calm) achievements.add('torque_master');
    if (lvl.fogBoost) achievements.add('fog_survivor');
    if (completedLevels.size === LEVELS.length) achievements.add('all_cleared');
    saveProgress();

    playVictoryMusic();
    // Celebratory multi-color particle burst
    spawnParticles(ball.x, ball.y, '#5eead4', 28, 250);
    spawnParticles(ball.x, ball.y, '#f5c469', 24, 210);
    spawnParticles(WORLD_W * 0.5, WORLD_H * 0.35, '#ffda8a', 26, 260);
    renderLevelStrip();

    const isLast = currentLevelIdx === LEVELS.length - 1;
    overlayEyebrow.textContent = `CONGRATULATIONS · ${'★'.repeat(earnedStars)}${'☆'.repeat(3 - earnedStars)}`;
    overlayTitle.textContent = isLast ? 'All 5 Levels Complete!' : `Level ${currentLevelIdx + 1} Cleared!`;
    overlayDesc.innerHTML = `
      <strong>${lvl.name}</strong> — Objectives Complete (${activeNodes.length}/${activeNodes.length} Nodes)<br>
      Final Score: <strong>${score}</strong> (Best: ${highScores[currentLevelIdx]}) · Accuracy: <strong>${accuracy}%</strong><br>
      Reward: <strong>${reward}</strong> · Achievements: <strong>${achievements.size}/${ACHIEVEMENTS.length}</strong>
    `;
    btnNextLevel.textContent = isLast ? 'Play Again' : 'Next Level';
    overlay.classList.remove('hidden');
  }

  function triggerLose(reason) {
    mode = 'lost';
    playDefeatMusic();
    spawnParticles(ball.x, ball.y, '#f87171', 22, 190);
    const collected = activeNodes.filter((n) => n.collected).length;
    const currentRatio = Math.max(0.15, Math.min(0.9, 0.5 + bridgeOffset / 240));
    const timeText = levelTimeLeft !== null ? `${Math.ceil(levelTimeLeft)}s` : '∞';
    overlayEyebrow.textContent = 'GAME OVER';
    overlayTitle.textContent = reason;
    overlayDesc.innerHTML = `
      Objectives: <strong>${collected}/${activeNodes.length}</strong> Nodes · Remaining Time: <strong>${timeText}</strong><br>
      Achieved Ratio: <strong>${currentRatio.toFixed(2)}</strong> · Best Score: <strong>${highScores[currentLevelIdx] || 0}</strong>
    `;
    btnNextLevel.textContent = 'Try Again';
    overlay.classList.remove('hidden');
  }

  function stepPhysics(dt) {
    if (isPaused) return;
    // Realistic flywheel angular momentum & bearing friction
    if (LEVELS[currentLevelIdx].unstableFlywheel && mode === 'run') {
      flywheelOmega += Math.sin(simTime * 5.2) * 0.12;
    }
    flywheelAngle += flywheelOmega * dt;
    flywheelOmega *= Math.pow(0.86, dt); // gentle rotational damping
    if (Math.abs(flywheelOmega) < 0.005) flywheelOmega = 0;
    flywheelSpeed = flywheelOmega;

    // Backspin torque spike warning countdown (disabled on calm practice levels)
    if (spikeWarningTimer > 0) spikeWarningTimer = Math.max(0, spikeWarningTimer - dt);
    if (mode === 'run' && !LEVELS[currentLevelIdx].calm) {
      spikeCooldown -= dt;
      if (spikeCooldown <= 0) {
        triggerBackspinSpike();
        spikeCooldown = 7 + Math.random() * 5;
      }
    }

    // Level countdown timer
    if (levelTimeLeft !== null && (mode === 'build' || mode === 'run')) {
      levelTimeLeft -= dt;
      if (levelTimeLeft <= 0) {
        levelTimeLeft = 0;
        triggerLose('Time Up!');
        return;
      }
    }

    // Update particles & string vibrations always
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    strings.forEach((s) => {
      if (s.vib > 0.01) {
        s.vib *= Math.pow(0.08, dt);
        s.vibPhase += dt * 44;
      } else {
        s.vib = 0;
      }
      if (s.glow > 0.01) s.glow *= Math.pow(0.15, dt);
    });

    if (mode !== 'run') return;

    const lvl = LEVELS[currentLevelIdx];
    const subDt = dt / SUBSTEPS;

    for (let step = 0; step < SUBSTEPS; step++) {
      simTime += subDt;
      ball.vy += GRAVITY * subDt;
      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // World bounds (left/right/top bounce; bottom out of bounds fails)
      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx) * 0.82;
        playHit();
      } else if (ball.x + ball.r > WORLD_W) {
        ball.x = WORLD_W - ball.r;
        ball.vx = -Math.abs(ball.vx) * 0.82;
        playHit();
      }
      if (ball.y - ball.r < 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy) * 0.82;
        playHit();
      }
      if (ball.y - ball.r > WORLD_H + 30) {
        triggerLose('Orb Lost!');
        return;
      }

      // Drawn monochord strings
      for (const s of strings) {
        const impact = collideCircleSegment(ball, s.x1, s.y1, s.x2, s.y2, 1.04 * coilPower);
        if (impact) {
          const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
          const freq = Math.max(180, Math.min(680, 720 - len * 1.4));
          playPluck(freq, 0.14);
          s.vib = Math.min(18, Math.max(6, impact * 0.04));
          s.glow = 1;
          spawnParticles(ball.x, ball.y, '#f5c469', 8, 120);
        }
      }

      // Static walls
      for (const w of lvl.walls) {
        if (collideCircleRect(ball, w, 0.78)) {
          playHit();
        }
      }

      // Moving damper bars
      for (const m of lvl.movers) {
        const mr = getMoverRect(m, simTime);
        if (collideCircleRect(ball, mr, 0.85)) {
          playPluck(220, 0.09);
        }
      }

      // Bumpers
      for (const b of lvl.bumpers) {
        const dx = ball.x - b.x;
        const dy = ball.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < ball.r + b.r && dist > 1e-4) {
          const ux = dx / dist;
          const uy = dy / dist;
          ball.x = b.x + ux * (ball.r + b.r);
          ball.y = b.y + uy * (ball.r + b.r);
          const vn = ball.vx * ux + ball.vy * uy;
          if (vn < 0) {
            ball.vx -= (1 + b.bounce) * vn * ux;
            ball.vy -= (1 + b.bounce) * vn * uy;
          } else {
            ball.vx += ux * 200;
            ball.vy += uy * 200;
          }
          playChime([440, 660]);
          spawnParticles(b.x + ux * b.r, b.y + uy * b.r, '#5eead4', 12, 160);
        }
      }

      // Hazards
      for (const h of lvl.hazards) {
        const closestX = Math.max(h.x, Math.min(ball.x, h.x + h.w));
        const closestY = Math.max(h.y, Math.min(ball.y, h.y + h.h));
        if (Math.hypot(ball.x - closestX, ball.y - closestY) < ball.r) {
          triggerLose('Static Spike!');
          return;
        }
      }

      // Tuning nodes
      for (const n of activeNodes) {
        if (!n.collected && Math.hypot(ball.x - n.x, ball.y - n.y) < ball.r + n.r) {
          n.collected = true;
          playChime([587.33, 880]);
          spawnParticles(n.x, n.y, '#5eead4', 16, 170);
          updateHUD();
        }
      }

      // Goal check
      const goalDist = Math.hypot(ball.x - lvl.goal.x, ball.y - lvl.goal.y);
      if (goalDist < lvl.goal.r) {
        const allCollected = activeNodes.every((n) => n.collected);
        if (allCollected) {
          triggerWin();
          return;
        }
      }
    }

    // Record trail
    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > 48) trail.shift();
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function toWorldCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H,
    };
  }

  function drawGrid() {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = step; x < WORLD_W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = step; y < WORLD_H; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawString(s, isPreview = false) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const midX = (s.x1 + s.x2) / 2;
    const midY = (s.y1 + s.y2) / 2;
    const amp = isPreview ? 0 : Math.sin(s.vibPhase) * s.vib;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.quadraticCurveTo(midX + nx * amp, midY + ny * amp, s.x2, s.y2);

    if (isPreview) {
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.72)';
      ctx.lineWidth = 3;
    } else {
      ctx.strokeStyle = s.glow > 0.1 ? '#ffebad' : '#f5c469';
      ctx.lineWidth = 4 + s.glow * 2.5;
      ctx.shadowColor = 'rgba(245, 196, 105, 0.85)';
      ctx.shadowBlur = 8 + s.glow * 14;
    }
    ctx.lineCap = 'round';
    ctx.stroke();

    // Brass anchor pegs (interactive draggable endpoints)
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    [
      [s.x1, s.y1],
      [s.x2, s.y2],
    ].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, isPreview ? 5 : 8, 0, Math.PI * 2);
      ctx.fillStyle = isPreview ? 'rgba(245,196,105,0.65)' : '#e0a94f';
      ctx.fill();
      ctx.strokeStyle = '#14120c';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Adjustable measurement markers & readout (length, frequency, tension)
    if (len >= 40) {
      const freq = Math.round(Math.max(120, Math.min(720, (740 - len * 1.45) * (0.75 + coilPower * 0.25))));
      const tension = Math.round((len * 0.28 + 30) * coilPower);

      // Ruler tick marks along the string
      const ticks = Math.max(2, Math.floor(len / 48));
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.32)';
      ctx.lineWidth = 1.2;
      for (let i = 1; i < ticks; i++) {
        const f = i / ticks;
        const tx = s.x1 + dx * f;
        const ty = s.y1 + dy * f;
        ctx.beginPath();
        ctx.moveTo(tx - nx * 6, ty - ny * 6);
        ctx.lineTo(tx + nx * 6, ty + ny * 6);
        ctx.stroke();
      }

      // Floating measurement pill
      const label = `${Math.round(len)}px · ${freq}Hz · ${tension}N`;
      ctx.font = '600 10px system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = midX + nx * 20;
      const ly = midY + ny * 20;
      ctx.fillStyle = 'rgba(12, 16, 26, 0.84)';
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2 - 6, ly - 9, tw + 12, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffda8a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }

  function drawFlywheel(cx, cy, radius, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Outer rim
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(8, radius * 0.14);
    ctx.strokeStyle = 'rgba(130, 102, 58, 0.24)';
    ctx.stroke();

    // Inner ring
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(245, 196, 105, 0.14)';
    ctx.stroke();

    // Spokes
    const spokes = 6;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radius * 0.96, Math.sin(a) * radius * 0.96);
      ctx.lineWidth = Math.max(4, radius * 0.08);
      ctx.strokeStyle = 'rgba(110, 88, 52, 0.24)';
      ctx.stroke();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(65, 56, 42, 0.55)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(245, 196, 105, 0.25)';
    ctx.stroke();

    ctx.restore();
  }

  const ENVIRONMENTS = [
    // Level 1: Calm Turbine Hall
    { bgTop: '#182438', bgBot: '#0d1320', waterTop: 'rgba(56, 189, 208, 0.22)', waterBot: 'rgba(12, 46, 68, 0.56)', crest: 'rgba(94, 234, 212, 0.34)', fogAlpha: 0.06, fogSpeed: 12, waveAmp: 3, waveSpeed: 2.0 },
    // Level 2: Spillway Conduit
    { bgTop: '#142b2e', bgBot: '#0a161a', waterTop: 'rgba(45, 212, 191, 0.26)', waterBot: 'rgba(10, 52, 54, 0.62)', crest: 'rgba(110, 231, 183, 0.44)', fogAlpha: 0.1, fogSpeed: 22, waveAmp: 5.5, waveSpeed: 3.1 },
    // Level 3: Twin Dynamo Chamber
    { bgTop: '#2a221c', bgBot: '#121014', waterTop: 'rgba(34, 152, 168, 0.24)', waterBot: 'rgba(12, 34, 48, 0.62)', crest: 'rgba(245, 196, 105, 0.42)', fogAlpha: 0.09, fogSpeed: 18, waveAmp: 4.5, waveSpeed: 2.6 },
    // Level 4: Overdrive Cavern
    { bgTop: '#2b1920', bgBot: '#110b10', waterTop: 'rgba(248, 113, 113, 0.18)', waterBot: 'rgba(28, 18, 36, 0.68)', crest: 'rgba(251, 191, 36, 0.46)', fogAlpha: 0.14, fogSpeed: 34, waveAmp: 7, waveSpeed: 4.2 },
    // Level 5: Grand Core Pit
    { bgTop: '#171c3a', bgBot: '#080b16', waterTop: 'rgba(94, 234, 212, 0.28)', waterBot: 'rgba(14, 24, 58, 0.72)', crest: 'rgba(125, 211, 252, 0.52)', fogAlpha: 0.16, fogSpeed: 28, waveAmp: 8, waveSpeed: 4.8 },
  ];

  function drawGear(cx, cy, radius, teeth, angle, color = 'rgba(245, 196, 105, 0.22)') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    const inner = radius * 0.82;
    const outer = radius;
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.25;
      const a2 = a0 + step * 0.5;
      const a3 = a0 + step * 0.75;
      if (i === 0) ctx.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
      else ctx.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
      ctx.lineTo(Math.cos(a1) * outer, Math.sin(a1) * outer);
      ctx.lineTo(Math.cos(a2) * outer, Math.sin(a2) * outer);
      ctx.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(42, 50, 68, 0.42)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 20, 30, 0.65)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHydroPitAtmosphere(t) {
    const env = ENVIRONMENTS[currentLevelIdx % ENVIRONMENTS.length];
    ctx.save();

    // Vertical industrial machinery columns & riveted pipes
    const cols = [60, 260, 500, 740, 940];
    cols.forEach((cx, i) => {
      const w = i % 2 === 0 ? 30 : 18;
      ctx.fillStyle = 'rgba(28, 36, 52, 0.52)';
      ctx.fillRect(cx - w / 2, 0, w, WORLD_H);
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - w / 2, 0, w, WORLD_H);
      // Rivets
      ctx.fillStyle = 'rgba(245, 196, 105, 0.12)';
      for (let ry = 40; ry < WORLD_H; ry += 70) {
        ctx.beginPath();
        ctx.arc(cx, ry, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Horizontal overhead conduit pipe
    ctx.fillStyle = 'rgba(38, 48, 68, 0.5)';
    ctx.fillRect(0, 26, WORLD_W, 14);
    ctx.fillStyle = 'rgba(245, 196, 105, 0.12)';
    ctx.fillRect(0, 28, WORLD_W, 2);

    // Industrial volumetric lighting beams from overhead rafters
    [220, 500, 780].forEach((lx, i) => {
      const sway = Math.sin(t * 0.45 + i * 1.4) * 18;
      const beamGrad = ctx.createLinearGradient(lx, 0, lx + sway, WORLD_H * 0.85);
      beamGrad.addColorStop(0, 'rgba(245, 196, 105, 0.08)');
      beamGrad.addColorStop(1, 'rgba(245, 196, 105, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(lx - 26, 0);
      ctx.lineTo(lx + 26, 0);
      ctx.lineTo(lx + 145 + sway, WORLD_H * 0.85);
      ctx.lineTo(lx - 145 + sway, WORLD_H * 0.85);
      ctx.closePath();
      ctx.fill();
    });

    // Floating ambient particles (mist/dust motes rising through light)
    ctx.fillStyle = 'rgba(255, 232, 180, 0.22)';
    for (let i = 0; i < 18; i++) {
      const px = (i * 61 + Math.sin(t * 0.7 + i) * 28 + WORLD_W) % WORLD_W;
      const py = (WORLD_H - ((t * (14 + (i % 4) * 5) + i * 47) % WORLD_H));
      const pr = 1 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional electrical sparks arcing along the conduit
    if (Math.sin(t * 7.3) > 0.94) {
      const sx = 160 + ((Math.floor(t * 2) * 197) % 680);
      spawnParticles(sx, 36, '#7dd3fc', 3, 95);
    }

    // Rotating flywheels in the turbine pit (driven by real angular momentum)
    drawFlywheel(170, 390, 96, flywheelAngle * 0.6);
    drawFlywheel(505, 310, 128, -flywheelAngle * 0.42);
    drawFlywheel(835, 420, 86, flywheelAngle * 0.78);

    // Interlocking mechanical gears synced to flywheel rotation
    drawGear(118, 496, 36, 12, -flywheelAngle * 0.9);
    drawGear(174, 520, 26, 9, flywheelAngle * 1.2 + 0.3);
    drawGear(888, 508, 34, 11, -flywheelAngle * 0.95);
    drawGear(938, 476, 22, 8, flywheelAngle * 1.3 + 0.2);

    // Live torque indicator bar under the primary assembly
    const torqueNorm = Math.max(-1, Math.min(1, flywheelOmega / 10));
    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 26, 0.72)';
    ctx.strokeStyle = 'rgba(245, 196, 105, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(18, 124, 130, 10, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = torqueNorm < 0 ? '#f87171' : '#5eead4';
    const mid = 83;
    ctx.fillRect(torqueNorm < 0 ? mid + torqueNorm * 62 : mid, 126, Math.abs(torqueNorm) * 62, 6);
    ctx.restore();

    // Animated flywheel-coil monochord assembly (HUD-mounted machinery unit)
    drawMonochordAssembly(18, 42, t);
    if (LEVELS[currentLevelIdx].dualAssemblies) {
      if (LEVELS[currentLevelIdx].interconnected) {
        ctx.save();
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(286, 76);
        ctx.lineTo(WORLD_W - 286, 76);
        ctx.stroke();
        ctx.restore();
      }
      drawMonochordAssembly(WORLD_W - 286, 42, t);
    }

    // Countdown timer badge (for timed levels like Level 2)
    if (levelTimeLeft !== null) {
      const secs = Math.ceil(levelTimeLeft);
      const low = secs <= 15;
      ctx.save();
      ctx.fillStyle = low ? 'rgba(248, 113, 113, 0.24)' : 'rgba(12, 16, 26, 0.78)';
      ctx.strokeStyle = low ? '#f87171' : 'rgba(245, 196, 105, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(WORLD_W - 114, 18, 96, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = low ? '#fecaca' : '#ffda8a';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`⏱ ${secs}s`, WORLD_W - 66, 33);
      ctx.restore();
    }

    // Backspin torque spike warning indicator
    if (spikeWarningTimer > 0) {
      const pulse = 0.55 + Math.sin(t * 22) * 0.45;
      ctx.save();
      ctx.fillStyle = `rgba(248, 113, 113, ${0.22 * pulse})`;
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.85 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WORLD_W / 2 - 126, 18, 252, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠ BACKSPIN TORQUE SPIKE!', WORLD_W / 2, 34);
      ctx.restore();
    }

    // Ambient background vibrating monochord strings across the pit
    for (let i = 0; i < 3; i++) {
      const yBase = 175 + i * 145;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 28) {
        const env = Math.sin((x / WORLD_W) * Math.PI);
        const y = yBase + Math.sin(t * (2.6 + i * 0.5) + x * 0.012) * 5 * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.1)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Flowing water channel at the bottom of the pit
    const waterTop = WORLD_H - 58;
    const wGrad = ctx.createLinearGradient(0, waterTop, 0, WORLD_H);
    wGrad.addColorStop(0, env.waterTop);
    wGrad.addColorStop(1, env.waterBot);
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 24) {
      const wy = waterTop + Math.sin(x * 0.02 + t * env.waveSpeed) * env.waveAmp + Math.cos(x * 0.045 - t * 1.9) * (env.waveAmp * 0.5);
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Glowing water crest highlights
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += 24) {
      const wy = waterTop + Math.sin(x * 0.02 + t * env.waveSpeed) * env.waveAmp + Math.cos(x * 0.045 - t * 1.9) * (env.waveAmp * 0.5);
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.strokeStyle = env.crest;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Drifting fog banks
    for (let i = 0; i < 6; i++) {
      const fx = ((t * (env.fogSpeed + i * 6) + i * 240) % (WORLD_W + 420)) - 210;
      const fy = WORLD_H - 65 - (i % 3) * 95 + Math.sin(t * 0.6 + i) * 14;
      const rx = 180 + (i % 2) * 70;
      const ry = 48 + (i % 3) * 14;
      const fGrad = ctx.createRadialGradient(fx, fy, 10, fx, fy, rx);
      fGrad.addColorStop(0, `rgba(190, 220, 232, ${env.fogAlpha})`);
      fGrad.addColorStop(1, 'rgba(190, 220, 232, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawMonochordAssembly(x, y, t) {
    ctx.save();
    ctx.translate(x, y);

    // Target harmonic ratios per level (Pythagorean string division)
    const LEVEL_RATIOS = [
      { label: '1:2', value: 0.5, name: 'Octave' },
      { label: '2:3', value: 0.667, name: 'Perfect 5th' },
      { label: '3:4', value: 0.75, name: 'Perfect 4th' },
      { label: '4:5', value: 0.8, name: 'Major 3rd' },
      { label: '3:5', value: 0.6, name: 'Major 6th' },
    ];
    const targetRatio = LEVEL_RATIOS[currentLevelIdx % LEVEL_RATIOS.length];
    const currentRatio = Math.max(0.15, Math.min(0.9, 0.5 + (bridgeOffset / 240)));
    const isInTune = Math.abs(currentRatio - targetRatio.value) <= 0.04;

    // Chassis baseplate
    ctx.fillStyle = 'rgba(20, 26, 40, 0.78)';
    ctx.strokeStyle = isInTune ? 'rgba(94, 234, 212, 0.75)' : 'rgba(245, 196, 105, 0.28)';
    ctx.lineWidth = isInTune ? 2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(0, 0, 268, 76, 10);
    ctx.fill();
    ctx.stroke();

    // Mini rotating flywheel inside assembly
    drawFlywheel(34, 34, 22, flywheelAngle * 1.4);

    // Dual magnetic coils (copper windings + pulsing field glow)
    const coilGlow = Math.min(1, Math.max(0.15, (coilPower - 0.5) * 0.9));
    [82, 134].forEach((cx) => {
      ctx.save();
      ctx.fillStyle = `rgba(94, 234, 212, ${coilGlow * 0.18})`;
      ctx.beginPath();
      ctx.arc(cx, 34, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9c5a2c';
      ctx.strokeStyle = '#f5c469';
      ctx.lineWidth = 1;
      ctx.fillRect(cx - 8, 22, 16, 24);
      ctx.strokeRect(cx - 8, 22, 16, 24);
      // Winding lines
      ctx.strokeStyle = 'rgba(255, 224, 170, 0.45)';
      for (let wy = 26; wy <= 42; wy += 4) {
        ctx.beginPath();
        ctx.moveTo(cx - 8, wy);
        ctx.lineTo(cx + 8, wy);
        ctx.stroke();
      }
      ctx.restore();
    });

    // String division ruler bar & target ratio marker
    const rX = 64;
    const rW = 100;
    const dividerX = rX + rW * currentRatio;
    const targetX = rX + rW * targetRatio.value;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rX, 54);
    ctx.lineTo(rX + rW, 54);
    ctx.stroke();
    // Target notch
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(targetX, 49);
    ctx.lineTo(targetX, 59);
    ctx.stroke();

    // Movable bridge divider support
    ctx.fillStyle = isInTune ? '#5eead4' : '#3c4a66';
    ctx.strokeStyle = isInTune ? '#ffffff' : '#f5c469';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(dividerX - 5, 52);
    ctx.lineTo(dividerX, 34);
    ctx.lineTo(dividerX + 5, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vibrating assembly string split into two harmonic segments
    ctx.beginPath();
    ctx.moveTo(rX, 34);
    const vibL = Math.sin(t * (16 / currentRatio)) * (2.2 * coilPower);
    ctx.quadraticCurveTo((rX + dividerX) / 2, 34 + vibL, dividerX, 34);
    ctx.strokeStyle = isInTune ? '#5eead4' : '#ffda8a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dividerX, 34);
    const vibR = Math.sin(t * (16 / (1 - currentRatio))) * (2.2 * coilPower);
    ctx.quadraticCurveTo((dividerX + rX + rW) / 2, 34 + vibR, rX + rW, 34);
    ctx.strokeStyle = isInTune ? '#5eead4' : 'rgba(255, 218, 138, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Ratio readout text
    ctx.fillStyle = isInTune ? '#5eead4' : 'rgba(238, 241, 247, 0.78)';
    ctx.font = '600 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`RATIO ${currentRatio.toFixed(2)} / ${targetRatio.label} ${isInTune ? '✓' : ''}`, rX + rW / 2, 68);

    // Mechanical analog indicator dial (Coil Power)
    ctx.beginPath();
    ctx.arc(216, 34, 19, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12, 16, 26, 0.9)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = isInTune ? '#5eead4' : 'rgba(245, 196, 105, 0.45)';
    ctx.stroke();
    const dialAngle = Math.PI * 0.8 + ((coilPower - 0.6) / 0.9) * Math.PI * 1.4;
    ctx.beginPath();
    ctx.moveTo(216, 34);
    ctx.lineTo(216 + Math.cos(dialAngle) * 14, 34 + Math.sin(dialAngle) * 14);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Indicator label (live coil & flywheel RPM)
    const rpm = Math.round((flywheelOmega * 60) / (Math.PI * 2));
    ctx.fillStyle = 'rgba(238, 241, 247, 0.78)';
    ctx.font = '600 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${rpm} RPM`, 216, 68);

    ctx.restore();
  }

  function render() {
    resizeCanvas();
    const scaleX = canvas.width / WORLD_W;
    const scaleY = canvas.height / WORLD_H;
    const nowSec = performance.now() * 0.001;

    ctx.save();
    ctx.scale(scaleX, scaleY);

    // Background gradient per level environment
    const env = ENVIRONMENTS[currentLevelIdx % ENVIRONMENTS.length];
    const bgGrad = ctx.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.25, 40, WORLD_W * 0.5, WORLD_H * 0.5, 650);
    bgGrad.addColorStop(0, env.bgTop);
    bgGrad.addColorStop(1, env.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    drawGrid();
    drawHydroPitAtmosphere(nowSec);

    const lvl = LEVELS[currentLevelIdx];

    // Static walls
    lvl.walls.forEach((w) => {
      ctx.save();
      ctx.fillStyle = '#263047';
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(w.x, w.y, w.w, w.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Movable bridges (hydraulic rails + riveted brass/steel decks)
    lvl.movers.forEach((m) => {
      const r = getMoverRect(m, simTime);
      ctx.save();
      // Guide rail behind the movable bridge
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (m.axis === 'y') {
        const cx = m.x + m.w / 2;
        ctx.moveTo(cx, m.y - m.amp);
        ctx.lineTo(cx, m.y + m.h + m.amp);
      } else {
        const cy = m.y + m.h / 2;
        ctx.moveTo(m.x - m.amp, cy);
        ctx.lineTo(m.x + m.w + m.amp, cy);
      }
      ctx.stroke();

      // Bridge body
      ctx.fillStyle = '#33415c';
      ctx.strokeStyle = '#f5c469';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      ctx.stroke();

      // Cross-truss details
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r.x + 5, r.y + 10);
      ctx.lineTo(r.x + r.w - 5, r.y + r.h - 10);
      ctx.moveTo(r.x + r.w - 5, r.y + 10);
      ctx.lineTo(r.x + 5, r.y + r.h - 10);
      ctx.stroke();
      ctx.restore();
    });

    // Hazards (static spikes)
    lvl.hazards.forEach((h) => {
      ctx.save();
      ctx.fillStyle = 'rgba(248, 113, 113, 0.22)';
      ctx.fillRect(h.x, h.y, h.w, h.h);
      const spikeW = 16;
      const count = Math.floor(h.w / spikeW);
      ctx.fillStyle = '#f87171';
      for (let i = 0; i < count; i++) {
        const sx = h.x + i * spikeW;
        ctx.beginPath();
        ctx.moveTo(sx, h.y + h.h);
        ctx.lineTo(sx + spikeW / 2, h.y);
        ctx.lineTo(sx + spikeW, h.y + h.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });

    // Bumpers
    lvl.bumpers.forEach((b) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(94, 234, 212, 0.14)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#5eead4';
      ctx.shadowColor = 'rgba(94, 234, 212, 0.65)';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    });

    // Goal (Harmonic Core) with optional changing visibility
    const allCollected = activeNodes.every((n) => n.collected);
    const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.07;
    const goalAlpha = lvl.shiftingGoal
      ? 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(nowSec * 1.8))
      : 1;
    ctx.save();
    ctx.globalAlpha = goalAlpha;
    ctx.beginPath();
    ctx.arc(lvl.goal.x, lvl.goal.y, lvl.goal.r * pulse, 0, Math.PI * 2);
    ctx.fillStyle = allCollected ? 'rgba(94, 234, 212, 0.16)' : 'rgba(148, 163, 184, 0.12)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = allCollected ? '#5eead4' : '#64748b';
    ctx.shadowColor = allCollected ? 'rgba(94, 234, 212, 0.8)' : 'transparent';
    ctx.shadowBlur = allCollected ? 16 : 0;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(lvl.goal.x, lvl.goal.y, lvl.goal.r * 0.48, 0, Math.PI * 2);
    ctx.strokeStyle = allCollected ? 'rgba(94, 234, 212, 0.7)' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Tuning Nodes
    activeNodes.forEach((n) => {
      if (n.collected) return;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(performance.now() * 0.0025);
      ctx.fillStyle = '#5eead4';
      ctx.shadowColor = 'rgba(94, 234, 212, 0.85)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -n.r);
      ctx.lineTo(n.r, 0);
      ctx.lineTo(0, n.r);
      ctx.lineTo(-n.r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Spawn ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(lvl.spawn.x, lvl.spawn.y, lvl.spawn.r + 7, 0, Math.PI * 2);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(245, 196, 105, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Launch direction arrow while in build mode
    if (mode === 'build' && (lvl.launchVel.x !== 0 || lvl.launchVel.y !== 0)) {
      ctx.save();
      const mag = Math.hypot(lvl.launchVel.x, lvl.launchVel.y) || 1;
      const ax = lvl.spawn.x + (lvl.launchVel.x / mag) * 44;
      const ay = lvl.spawn.y + (lvl.launchVel.y / mag) * 44;
      ctx.beginPath();
      ctx.moveTo(lvl.spawn.x, lvl.spawn.y);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = 'rgba(245, 196, 105, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.restore();
    }

    // Drawn strings
    strings.forEach((s) => drawString(s, false));

    // Drag preview string
    if (dragStart && dragEnd) {
      drawString(
        { x1: dragStart.x, y1: dragStart.y, x2: dragEnd.x, y2: dragEnd.y, vib: 0, glow: 0 },
        true
      );
    }

    // Orb trail
    if (trail.length > 1) {
      ctx.save();
      for (let i = 1; i < trail.length; i++) {
        const a = i / trail.length;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.strokeStyle = `rgba(245, 196, 105, ${a * 0.42})`;
        ctx.lineWidth = Math.max(1, ball.r * 0.55 * a);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dynamo Orb
    ctx.save();
    const orbGrad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, ball.r);
    orbGrad.addColorStop(0, '#fff4d4');
    orbGrad.addColorStop(0.55, '#f5c469');
    orbGrad.addColorStop(1, '#b8761c');
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = orbGrad;
    ctx.shadowColor = 'rgba(245, 196, 105, 0.65)';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.restore();

    // Particles
    particles.forEach((p) => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.restore();
  }

  const tLevel = document.getElementById('tLevel');
  const tScore = document.getElementById('tScore');
  const tTime = document.getElementById('tTime');
  const tRpm = document.getElementById('tRpm');
  const tFreq = document.getElementById('tFreq');
  const tBridge = document.getElementById('tBridge');
  const tRatio = document.getElementById('tRatio');
  const tTorque = document.getElementById('tTorque');
  const tObj = document.getElementById('tObj');

  function updateTelemetry() {
    if (!tLevel) return;
    const lvl = LEVELS[currentLevelIdx];
    const rpm = Math.round((flywheelOmega * 60) / (Math.PI * 2));
    const currentRatio = Math.max(0.15, Math.min(0.9, 0.5 + bridgeOffset / 240));
    const torquePct = Math.round((Math.abs(flywheelOmega) / 10) * 100);
    let freqText = '-- Hz';
    if (strings.length > 0) {
      const s = strings[strings.length - 1];
      const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
      const hz = Math.round(Math.max(120, Math.min(720, (740 - len * 1.45) * (0.75 + coilPower * 0.25))));
      freqText = `${hz} Hz`;
    }
    const collected = activeNodes.filter((n) => n.collected).length;
    tLevel.textContent = `${currentLevelIdx + 1}/${LEVELS.length}`;
    tScore.textContent = String(highScores[currentLevelIdx] || 0);
    tTime.textContent = levelTimeLeft !== null ? `${Math.ceil(levelTimeLeft)}s` : '∞';
    tRpm.textContent = `${rpm} RPM`;
    tFreq.textContent = freqText;
    tBridge.textContent = `${Math.round(bridgeOffset)}`;
    tRatio.textContent = currentRatio.toFixed(2);
    tTorque.textContent = `${torquePct}%`;
    tObj.textContent = `${collected}/${activeNodes.length}`;
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - lastFrame) / 1000);
    lastFrame = now;
    stepPhysics(dt);
    updateTelemetry();
    render();
    requestAnimationFrame(loop);
  }

  // Pointer input for drawing strings & dragging interactive endpoints
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'build') return;
    ensureAudio();
    const pt = toWorldCoords(e.clientX, e.clientY);

    // Check if clicking on the monochord assembly bridge ruler (x: 18+64..18+164, y: 42+28..42+64)
    if (pt.x >= 72 && pt.x <= 192 && pt.y >= 64 && pt.y <= 112) {
      draggingBridge = true;
      canvas.setPointerCapture(e.pointerId);
      const ratio = Math.max(0.15, Math.min(0.9, (pt.x - 82) / 100));
      bridgeOffset = (ratio - 0.5) * 240;
      return;
    }

    // Check if clicking near an existing string endpoint to adjust it
    for (let i = strings.length - 1; i >= 0; i--) {
      const s = strings[i];
      if (Math.hypot(pt.x - s.x1, pt.y - s.y1) <= 14) {
        draggingEndpoint = { stringIdx: i, end: 1 };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (Math.hypot(pt.x - s.x2, pt.y - s.y2) <= 14) {
        draggingEndpoint = { stringIdx: i, end: 2 };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (strings.length >= LEVELS[currentLevelIdx].maxStrings) return;
    canvas.setPointerCapture(e.pointerId);
    dragStart = pt;
    dragEnd = pt;
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = toWorldCoords(e.clientX, e.clientY);
    if (draggingBridge) {
      const targetRatios = [0.5, 0.667, 0.75, 0.8, 0.6];
      const target = targetRatios[currentLevelIdx % targetRatios.length];
      let ratio = Math.max(0.15, Math.min(0.9, (pt.x - 82) / 100));
      // Magnetic detent snap to exact harmonic ratio
      if (Math.abs(ratio - target) <= 0.025) {
        ratio = target;
      }
      bridgeOffset = Math.max(-120, Math.min(120, (ratio - 0.5) * 240));
      return;
    }
    if (draggingEndpoint) {
      const s = strings[draggingEndpoint.stringIdx];
      if (s) {
        if (draggingEndpoint.end === 1) {
          s.x1 = pt.x;
          s.y1 = pt.y;
        } else {
          s.x2 = pt.x;
          s.y2 = pt.y;
        }
        s.vib = 4;
        s.glow = 0.5;
      }
      return;
    }
    if (!dragStart) return;
    const dx = pt.x - dragStart.x;
    const dy = pt.y - dragStart.y;
    const len = Math.hypot(dx, dy);
    if (len > MAX_STRING_LEN) {
      dragEnd = {
        x: dragStart.x + (dx / len) * MAX_STRING_LEN,
        y: dragStart.y + (dy / len) * MAX_STRING_LEN,
      };
    } else {
      dragEnd = pt;
    }
  });

  function finishDrag() {
    if (draggingBridge) {
      draggingBridge = false;
      const targetRatios = [0.5, 0.667, 0.75, 0.8, 0.6];
      const target = targetRatios[currentLevelIdx % targetRatios.length];
      const current = 0.5 + bridgeOffset / 240;
      if (Math.abs(current - target) <= 0.025) {
        bridgeOffset = (target - 0.5) * 240;
        playChime([523.25, 783.99]);
      }
      return;
    }
    if (draggingEndpoint) {
      const s = strings[draggingEndpoint.stringIdx];
      if (s) {
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
        const freq = Math.max(190, Math.min(640, 700 - len * 1.4));
        playPluck(freq, 0.1);
      }
      draggingEndpoint = null;
      return;
    }
    if (!dragStart || !dragEnd) {
      dragStart = null;
      dragEnd = null;
      return;
    }
    const len = Math.hypot(dragEnd.x - dragStart.x, dragEnd.y - dragStart.y);
    if (len >= MIN_STRING_LEN && strings.length < LEVELS[currentLevelIdx].maxStrings) {
      strings.push({
        x1: dragStart.x,
        y1: dragStart.y,
        x2: dragEnd.x,
        y2: dragEnd.y,
        vib: 8,
        vibPhase: 0,
        glow: 0.7,
      });
      const freq = Math.max(190, Math.min(640, 700 - len * 1.4));
      playPluck(freq, 0.11);
      updateHUD();
    }
    dragStart = null;
    dragEnd = null;
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  // Buttons
  btnLaunch.addEventListener('click', () => {
    ensureAudio();
    if (mode === 'build') {
      mode = 'run';
      updateHUD();
    } else {
      resetOrbOnly();
    }
  });

  btnUndo.addEventListener('click', () => {
    if (strings.length > 0) {
      strings.pop();
      if (mode !== 'build') resetOrbOnly();
      else updateHUD();
    }
  });

  btnClear.addEventListener('click', () => {
    strings = [];
    if (mode !== 'build') resetOrbOnly();
    else updateHUD();
  });

  btnReset.addEventListener('click', () => resetOrbOnly());

  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) ensureAudio();
    syncAudioUI();
  });

  btnPause.addEventListener('click', () => {
    isPaused = !isPaused;
    btnPause.textContent = isPaused ? 'Resume' : 'Pause';
  });

  btnSpinFlywheel.addEventListener('click', () => {
    flywheelOmega = Math.max(-10, Math.min(10, flywheelOmega + 2.2));
    playFlywheelClick();
  });

  btnResetBridge.addEventListener('click', () => {
    bridgeOffset = 0;
    playBridgeSlide();
  });

  btnNextHud.addEventListener('click', () => {
    loadLevel((currentLevelIdx + 1) % LEVELS.length, false);
  });

  btnMusicHud.addEventListener('click', () => {
    musicEnabled = !musicEnabled;
    if (musicEnabled) {
      ensureAudio();
      startMusicLoop();
    }
    btnMusicHud.style.opacity = musicEnabled ? '1' : '0.45';
    syncAudioUI();
  });

  // Main menu controls & modals
  function openMainMenu() {
    mainMenu.classList.remove('hidden');
    levelsModal.classList.add('hidden');
    instructionsModal.classList.add('hidden');
    settingsModal.classList.add('hidden');
    exitModal.classList.add('hidden');
  }

  const LEVEL_META = [
    { diff: 'Calm', desc: 'Guided practice with one assembly, a starter string, and no timer.' },
    { diff: 'Easy', desc: 'Multiple strings, fading core, drifting fog, and a 90s timer.' },
    { diff: 'Medium', desc: 'Two synchronized assemblies, separate bridges, and 3:4 ratio.' },
    { diff: 'Hard', desc: 'Unstable flywheel, stronger torque spikes, 4:5 ratio, and 60s limit.' },
    { diff: 'Master', desc: 'Interconnected finale with dual assemblies, spikes, and 3:5 ratio.' },
  ];

  function buildLevelPreviewSVG(lvl) {
    const sx = 180 / WORLD_W;
    const sy = 74 / WORLD_H;
    const walls = lvl.walls
      .map((w) => `<rect x="${(w.x * sx).toFixed(1)}" y="${(w.y * sy).toFixed(1)}" width="${(w.w * sx).toFixed(1)}" height="${(w.h * sy).toFixed(1)}" fill="#33415c" rx="1"/>`)
      .join('');
    const nodes = lvl.nodes
      .map((n) => `<circle cx="${(n.x * sx).toFixed(1)}" cy="${(n.y * sy).toFixed(1)}" r="3" fill="#5eead4"/>`)
      .join('');
    const spawn = `<circle cx="${(lvl.spawn.x * sx).toFixed(1)}" cy="${(lvl.spawn.y * sy).toFixed(1)}" r="3.5" fill="#f5c469"/>`;
    const goal = `<circle cx="${(lvl.goal.x * sx).toFixed(1)}" cy="${(lvl.goal.y * sy).toFixed(1)}" r="5" fill="none" stroke="#5eead4" stroke-width="1.8"/>`;
    return `<svg class="level-preview" viewBox="0 0 180 74" preserveAspectRatio="xMidYMid meet">${walls}${nodes}${spawn}${goal}</svg>`;
  }

  function renderLevelsGrid() {
    levelsGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const meta = LEVEL_META[idx] || { diff: 'Normal', desc: '' };
      const unlocked = idx === 0 || completedLevels.has(idx - 1) || completedLevels.has(idx);
      const done = completedLevels.has(idx);
      const stars = levelStars[idx] || (done ? 1 : 0);
      const best = highScores[idx] || 0;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card-btn';
      if (done) btn.classList.add('completed');
      if (!unlocked) btn.classList.add('locked');
      btn.disabled = !unlocked;
      btn.innerHTML = `
        ${buildLevelPreviewSVG(lvl)}
        <div class="level-card-head">
          <span class="level-card-num">Level ${idx + 1} ${!unlocked ? '🔒' : done ? '✓' : ''}</span>
          <span class="level-diff">${meta.diff}</span>
        </div>
        <div class="level-card-name">${lvl.name}</div>
        <div class="level-card-desc">${meta.desc}</div>
        <div class="level-card-meta">
          <span class="level-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
          <span>Best: ${best}</span>
        </div>`;
      if (unlocked) {
        btn.addEventListener('click', () => {
          ensureAudio();
          startMusicLoop();
          loadLevel(idx, false);
          levelsModal.classList.add('hidden');
          mainMenu.classList.add('hidden');
        });
      }
      levelsGrid.appendChild(btn);
    });
  }

  btnMenu.addEventListener('click', openMainMenu);

  menuPlay.addEventListener('click', () => {
    ensureAudio();
    startMusicLoop();
    mainMenu.classList.add('hidden');
    playPluck(329.63, 0.12);
  });

  menuLevels.addEventListener('click', () => {
    renderLevelsGrid();
    levelsModal.classList.remove('hidden');
  });
  closeLevelsModal.addEventListener('click', () => levelsModal.classList.add('hidden'));

  menuInstructions.addEventListener('click', () => instructionsModal.classList.remove('hidden'));
  closeInstructionsModal.addEventListener('click', () => instructionsModal.classList.add('hidden'));

  menuSettings.addEventListener('click', () => settingsModal.classList.remove('hidden'));
  closeSettingsModal.addEventListener('click', () => settingsModal.classList.add('hidden'));

  menuMusic.addEventListener('click', () => {
    musicEnabled = !musicEnabled;
    if (musicEnabled) {
      ensureAudio();
      startMusicLoop();
    }
    syncAudioUI();
  });

  menuSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) {
      ensureAudio();
      playPluck(392.0, 0.1);
    }
    syncAudioUI();
  });

  toggleMusic.addEventListener('change', () => {
    musicEnabled = toggleMusic.checked;
    if (musicEnabled) {
      ensureAudio();
      startMusicLoop();
    }
    syncAudioUI();
  });

  toggleSound.addEventListener('change', () => {
    soundEnabled = toggleSound.checked;
    if (soundEnabled) ensureAudio();
    syncAudioUI();
  });

  musicVolumeInput.addEventListener('input', () => {
    musicVolume = Number(musicVolumeInput.value) / 100;
  });

  sfxVolumeInput.addEventListener('input', () => {
    sfxVolume = Number(sfxVolumeInput.value) / 100;
  });

  btnResetProgress.addEventListener('click', () => {
    completedLevels.clear();
    highScores = {};
    levelStars = {};
    achievements.clear();
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    renderLevelStrip();
    renderLevelsGrid();
    loadLevel(0, false);
  });

  menuExit.addEventListener('click', () => exitModal.classList.remove('hidden'));
  closeExitModal.addEventListener('click', () => exitModal.classList.add('hidden'));

  btnReplayLevel.addEventListener('click', () => resetOrbOnly());

  btnNextLevel.addEventListener('click', () => {
    if (mode === 'lost') {
      resetOrbOnly();
      return;
    }
    const next = (currentLevelIdx + 1) % LEVELS.length;
    loadLevel(next, false);
  });

  // Mouse wheel imparts flywheel rotational impulse (forward or backspin)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    flywheelOmega = Math.max(-10, Math.min(10, flywheelOmega + (e.deltaY < 0 ? 1.1 : -1.1)));
    playFlywheelClick();
  }, { passive: false });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (!levelsModal.classList.contains('hidden')) levelsModal.classList.add('hidden');
      else if (!instructionsModal.classList.contains('hidden')) instructionsModal.classList.add('hidden');
      else if (!settingsModal.classList.contains('hidden')) settingsModal.classList.add('hidden');
      else if (!exitModal.classList.contains('hidden')) exitModal.classList.add('hidden');
      else if (mainMenu.classList.contains('hidden')) openMainMenu();
      return;
    }
    if (!mainMenu.classList.contains('hidden')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      btnLaunch.click();
    } else if (e.key === 'r' || e.key === 'R') {
      resetOrbOnly();
    } else if (e.key === 'z' || e.key === 'Z') {
      btnUndo.click();
    } else if (e.key === 'c' || e.key === 'C') {
      btnClear.click();
    } else if (e.key === 'q' || e.key === 'Q') {
      flywheelOmega = Math.max(-10, flywheelOmega - 1.2); // backspin torque
      playFlywheelClick();
    } else if (e.key === 'e' || e.key === 'E') {
      flywheelOmega = Math.min(10, flywheelOmega + 1.2);  // forward torque
      playFlywheelClick();
    } else if (e.key === 'x' || e.key === 'X') {
      flywheelOmega *= 0.2; // brake flywheel
      playHit();
    } else if (e.key === 't' || e.key === 'T') {
      triggerBackspinSpike(); // manual test trigger for torque spike
    } else if (e.key === '[') {
      coilPower = Math.max(0.6, coilPower - 0.1);
      playCoilTune();
    } else if (e.key === ']') {
      coilPower = Math.min(1.5, coilPower + 0.1);
      playCoilTune();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      bridgeOffset = Math.max(-120, bridgeOffset - 12);
      playBridgeSlide();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      bridgeOffset = Math.min(120, bridgeOffset + 12);
      playBridgeSlide();
    } else if (e.key === 'p' || e.key === 'P') {
      strings.forEach((s) => {
        s.vib = 14;
        s.glow = 1;
      });
      if (strings.length > 0) playPluck(329.63, 0.14);
    } else if (mode === 'build' && ['w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
      const k = e.key.toLowerCase();
      if (k === 'w') assemblyOffset.y = Math.max(-80, assemblyOffset.y - 10);
      if (k === 's') assemblyOffset.y = Math.min(80, assemblyOffset.y + 10);
      if (k === 'a') assemblyOffset.x = Math.max(-80, assemblyOffset.x - 10);
      if (k === 'd') assemblyOffset.x = Math.min(80, assemblyOffset.x + 10);
      const lvl = LEVELS[currentLevelIdx];
      ball.x = lvl.spawn.x + assemblyOffset.x;
      ball.y = lvl.spawn.y + assemblyOffset.y;
    }
  });

  // Animated background for the main menu (vibrating monochord strings & glowing orbs)
  function renderMenuBg(now) {
    if (!mainMenu.classList.contains('hidden')) {
      const w = menuBgCanvas.width = window.innerWidth;
      const h = menuBgCanvas.height = window.innerHeight;
      const t = now * 0.0012;
      menuBgCtx.clearRect(0, 0, w, h);

      const stringCount = 6;
      for (let i = 0; i < stringCount; i++) {
        const yBase = (h / (stringCount + 1)) * (i + 1);
        const amp = 14 + Math.sin(t * 0.7 + i * 1.1) * 18;
        menuBgCtx.save();
        menuBgCtx.beginPath();
        for (let x = 0; x <= w; x += 24) {
          const env = Math.sin((x / w) * Math.PI);
          const y = yBase + Math.sin(t * (2.2 + i * 0.35) + x * 0.008) * amp * env;
          if (x === 0) menuBgCtx.moveTo(x, y);
          else menuBgCtx.lineTo(x, y);
        }
        menuBgCtx.strokeStyle = i % 2 === 0
          ? 'rgba(245, 196, 105, 0.28)'
          : 'rgba(94, 234, 212, 0.2)';
        menuBgCtx.lineWidth = i % 2 === 0 ? 2 : 1.5;
        menuBgCtx.stroke();
        menuBgCtx.restore();
      }
    }
    requestAnimationFrame(renderMenuBg);
  }

  // Start
  syncAudioUI();
  loadLevel(0, false);
  requestAnimationFrame(loop);
  requestAnimationFrame(renderMenuBg);
})();
