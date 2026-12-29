/* ==========================================================
   Halcyon Thermopile — Phase 12: Connect Everything
   No ES modules; opens directly from index.html via <script defer>.
   ========================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "halcyon_thermopile_state_v1";

  const CATALOG = [
    { id: 1, title: "Sheltered Cove Tidepools", difficulty: "Easy", filterKey: "easy", nodes: 2, doors: "1 door (2 surges)", eddies: "No eddies", twist: "Starter Basin", desc: "A calm coastal cove to learn cooling embers and your first expansion/contraction cycle with two clear thermal nodes.", accent: "#2dd4bf" },
    { id: 2, title: "Moon Tide Surge", difficulty: "Easy+", filterKey: "easy", nodes: 4, doors: "2 doors (in order)", eddies: "3 patrolling eddies", twist: "Ordered Gates", desc: "A 95-second lunar surge! Unlock two pressure doors in sequence while 3 patrolling eddies sweep across the lane.", accent: "#38bdf8" },
    { id: 3, title: "Amber Vent Channel", difficulty: "Medium", filterKey: "medium", nodes: 3, doors: "2 doors", eddies: "1 anchored eddy", twist: "Heat Vents", desc: "Timed amber vents expand narrow causeways during the hot half of the cycle while a steady eddy guards the return curve.", accent: "#f59e0b" },
    { id: 4, title: "Brinefold Sluices", difficulty: "Medium", filterKey: "medium", nodes: 4, doors: "3 doors", eddies: "2 counter eddies", twist: "Dual Sluices", desc: "Alternating tidal sluices open and shut in pairs as two counter-spinning eddies bend your ember routes.", accent: "#38bdf8" },
    { id: 5, title: "Kelp Thermocline", difficulty: "Medium+", filterKey: "medium", nodes: 4, doors: "2 doors", eddies: "3 drifting eddies", twist: "Split Temp Layers", desc: "Warm and cold water layers split the pool. Crossing the thermocline flips how quickly your cooling embers lose charge.", accent: "#2dd4bf" },
    { id: 6, title: "Sunken Brazier Steps", difficulty: "Hard", filterKey: "hard", nodes: 5, doors: "3 doors (in order)", eddies: "2 sweeping eddies", twist: "Terrace Timing", desc: "Stepped limestone terraces ask you to chain contraction bridges quickly before ordered pressure doors reset.", accent: "#f59e0b" },
    { id: 7, title: "Riptide Condenser", difficulty: "Hard", filterKey: "hard", nodes: 5, doors: "4 doors", eddies: "3 surging eddies", twist: "Riptide Pulses", desc: "Periodic riptide waves surge down the center channel, shifting eddies outward and squeezing your safe window.", accent: "#ff7a3d" },
    { id: 8, title: "Glass Reef Lattice", difficulty: "Expert", filterKey: "expert", nodes: 6, doors: "4 doors (dual seq)", eddies: "4 orbiting eddies", twist: "Reef Prisms", desc: "Crystalline reef prisms split a single thermal path across a symmetric lattice ringed by orbiting currents.", accent: "#a78bfa" },
    { id: 9, title: "Caldera Undertow", difficulty: "Expert", filterKey: "expert", nodes: 6, doors: "5 doors", eddies: "4 volatile eddies", twist: "Reversing Current", desc: "Rapid expansion spikes overheat uncooled embers while the deep caldera undertow reverses direction each cycle.", accent: "#a78bfa" },
    { id: 10, title: "Halcyon Thermopile Core", difficulty: "Master", filterKey: "master", nodes: 7, doors: "5 doors (strict order)", eddies: "5 dynamic eddies", twist: "Grand Finale", desc: "The final crucible: ordered gates, split thermoclines, and surging eddies converge around the beating heart of the thermopile.", accent: "#fb7185" }
  ];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return {
          cleared: [],
          bestTimes: {},
          audio: true,
          motion: true,
          ...JSON.parse(raw)
        };
      }
    } catch {}
    return { cleared: [], bestTimes: {}, audio: true, motion: true };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function formatTimer(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function init() {
    const state = loadState();
    let activeFilter = "all";
    let currentLevelId = 1;

    const sound = window.Halcyon && window.Halcyon.sound;
    const gameView = document.getElementById("game-view");
    const gameCanvas = document.getElementById("game-canvas");
    const resultModal = document.getElementById("result-modal");

    function playChime(freq = 520) {
      if (!state.audio || !sound) return;
      sound.setMuted(false);
      sound.playTone({ freq, duration: 0.14, type: "sine", volume: 0.05 });
    }

    function updateProgressUI() {
      if (sound) sound.setMuted(!state.audio);
      document.getElementById("progress-pill").textContent = `${state.cleared.length} / ${CATALOG.length} Cleared`;
      document.getElementById("audio-label").textContent = state.audio ? "SFX: On" : "SFX: Off";
      document.getElementById("audio-toggle").classList.toggle("off", !state.audio);
      document.getElementById("game-mute-label").textContent = state.audio ? "Mute" : "Unmute";
      document.getElementById("game-mute-btn").classList.toggle("off", !state.audio);
      document.getElementById("motion-label").textContent = state.motion ? "Motion: On" : "Motion: Off";
      document.getElementById("motion-toggle").classList.toggle("off", !state.motion);
    }

    function makeMiniMapSvg(level) {
      const nodeCount = level.nodes;
      const dots = Array.from({ length: nodeCount }, (_, i) => {
        const x = 18 + (i * (220 / Math.max(1, nodeCount - 1)));
        const y = 27 + Math.sin(i * 1.4 + level.id) * 11;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${i === 0 ? "#ff7a3d" : level.accent}" />`;
      }).join("");

      const hasEddy = !level.eddies.toLowerCase().includes("no eddies");
      const eddyRing = hasEddy
        ? `<circle cx="${128 + (level.id % 3) * 18 - 18}" cy="27" r="14" fill="none" stroke="rgba(45,212,191,0.55)" stroke-dasharray="4 3" stroke-width="1.6"/>`
        : "";

      const doorMatch = level.doors.match(/\d+/);
      const doorCount = doorMatch ? Number(doorMatch[0]) : 0;
      const doorsSvg = Array.from({ length: Math.min(doorCount, 4) }, (_, i) => {
        const x = 62 + i * 44;
        return `<rect x="${x}" y="17" width="4" height="20" rx="2" fill="rgba(245,158,11,0.75)"/>`;
      }).join("");

      const pathPts = Array.from({ length: nodeCount }, (_, i) => {
        const x = 18 + (i * (220 / Math.max(1, nodeCount - 1)));
        const y = 27 + Math.sin(i * 1.4 + level.id) * 11;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(" ");

      return `
        <svg viewBox="0 0 256 54" width="100%" height="54" aria-hidden="true">
          <polyline points="${pathPts}" fill="none" stroke="rgba(125,211,252,0.28)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          ${eddyRing}
          ${doorsSvg}
          ${dots}
        </svg>
      `;
    }

    function renderLevels() {
      const grid = document.getElementById("levels-grid");
      const filtered = activeFilter === "all"
        ? CATALOG
        : CATALOG.filter((l) => l.filterKey === activeFilter);

      grid.innerHTML = filtered.map((lvl) => {
        const isCleared = state.cleared.includes(lvl.id);
        const isUnlocked = lvl.id === 1 || state.cleared.includes(lvl.id - 1);
        const bestTime = state.bestTimes[lvl.id];
        const statusText = isCleared
          ? (bestTime != null ? `✓ Cleared · Best ${formatTimer(bestTime)}` : "✓ Cleared")
          : (isUnlocked ? "Ready to play" : `Clear Level ${lvl.id - 1} to unlock`);

        return `
          <article class="level-card${isUnlocked ? "" : " locked"}">
            <div class="level-top">
              <div class="level-id-wrap">
                <div class="level-num">${lvl.id}</div>
                <div>
                  <h3 class="level-title">${lvl.title}</h3>
                  <div class="level-sub">${lvl.twist}</div>
                </div>
              </div>
              ${isUnlocked
                ? `<span class="diff-badge diff-${lvl.filterKey}">${lvl.difficulty}</span>`
                : `<span class="lock-pill">Locked</span>`
              }
            </div>
            <div class="level-preview">${makeMiniMapSvg(lvl)}</div>
            <p class="level-desc">${lvl.desc}</p>
            <div class="level-stats">
              <span class="stat-chip">${lvl.nodes} nodes</span>
              <span class="stat-chip">${lvl.doors}</span>
              <span class="stat-chip">${lvl.eddies}</span>
            </div>
            <div class="level-footer">
              <span class="status-text">${statusText}</span>
              <button class="play-lvl-btn" type="button" data-launch="${lvl.id}" ${isUnlocked ? "" : "disabled"}>
                ${isUnlocked ? `Play Level ${lvl.id}` : "Locked"}
              </button>
            </div>
          </article>
        `;
      }).join("");
    }

    function showView(viewName) {
      document.querySelectorAll(".view").forEach((el) => {
        el.classList.toggle("active", el.id === `view-${viewName}`);
      });
      document.querySelectorAll(".nav-tab").forEach((tab) => {
        tab.classList.toggle("active", tab.dataset.nav === viewName);
      });
      playChime(viewName === "levels" ? 620 : 480);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function updateHud(snap) {
      const isExp = snap.phase === "expansion";
      const pct = Math.round(snap.phaseProgress * 100);

      document.getElementById("hud-lvl-num").textContent = `Level ${snap.levelId}`;
      document.getElementById("hud-lvl-name").textContent = snap.name;

      const phaseLabel = document.getElementById("hud-phase-label");
      phaseLabel.textContent = isExp ? "Expansion" : "Contraction";
      phaseLabel.className = `phase-name ${snap.phase}`;
      document.getElementById("hud-phase-pct").textContent = `${pct}%`;

      gameView.classList.toggle("phase-expansion", isExp);
      gameView.classList.toggle("phase-contraction", !isExp);

      const phaseFill = document.getElementById("hud-phase-fill");
      phaseFill.style.width = `${pct}%`;
      phaseFill.classList.toggle("contraction", !isExp);
      document.getElementById("hud-phase-bar-wrap").setAttribute("aria-valuenow", String(pct));

      const heatPct = Math.round(snap.rigHeat);
      document.getElementById("hud-rig-heat").textContent = `${heatPct}%`;
      const heatFill = document.getElementById("hud-heat-fill");
      if (heatFill) {
        heatFill.style.width = `${heatPct}%`;
        heatFill.classList.toggle("temp-cold", heatPct < 35);
        heatFill.classList.toggle("temp-warm", heatPct >= 35 && heatPct < 70);
        heatFill.classList.toggle("temp-hot", heatPct >= 70);
      }
      const heatWrap = document.getElementById("hud-heat-bar-wrap");
      if (heatWrap) heatWrap.setAttribute("aria-valuenow", String(heatPct));
      document.getElementById("hud-doors").textContent = `${snap.doorsOpen} / ${snap.doorsTotal}`;
      document.getElementById("hud-timer").textContent = formatTimer(snap.timeLeft);
    }

    function openResult(outcome, snap) {
      const isWin = outcome === "win";
      const lvl = CATALOG.find((l) => l.id === currentLevelId) || CATALOG[0];
      const badge = document.getElementById("result-badge");
      badge.textContent = isWin ? "Basin Balanced" : "Moon-Tide Expired";
      badge.className = `result-badge ${isWin ? "win" : "lose"}`;
      document.getElementById("result-title").textContent = isWin ? "Level Complete!" : "Thermopile Cooled";
      document.getElementById("result-desc").textContent = isWin
        ? `${lvl.title} stabilized before the moon-tide turned.`
        : `The ember lost thermal charge in ${lvl.title}. Try again!`;

      document.getElementById("result-heat").textContent = `${Math.round(snap.rigHeat)}%`;
      document.getElementById("result-doors").textContent = `${snap.doorsOpen} / ${snap.doorsTotal}`;
      document.getElementById("result-time").textContent = formatTimer(snap.timeLeft);

      const nextBtn = document.getElementById("result-next-btn");
      nextBtn.style.display = isWin && currentLevelId < CATALOG.length ? "inline-flex" : "none";

      if (isWin) {
        if (!state.cleared.includes(currentLevelId)) {
          state.cleared.push(currentLevelId);
        }
        const prevBest = state.bestTimes[currentLevelId];
        if (prevBest == null || snap.timeLeft > prevBest) {
          state.bestTimes[currentLevelId] = snap.timeLeft;
        }
        saveState(state);
        updateProgressUI();
        renderLevels();
      }

      resultModal.classList.add("open");
      setTimeout(() => {
        (isWin && currentLevelId < CATALOG.length
          ? nextBtn
          : document.getElementById("result-retry-btn")
        ).focus();
      }, 20);
    }

    const game = new window.Halcyon.ThermopileGame({
      canvas: gameCanvas,
      onHudUpdate: updateHud,
      onHint: (text) => {
        document.getElementById("game-hint-text").textContent = text;
      },
      onWin: (snap) => openResult("win", snap),
      onLose: (snap) => openResult("lose", snap),
      onExit: exitGameView
    });

    function startLevel(levelId) {
      currentLevelId = Number(levelId);
      resultModal.classList.remove("open");
      document.body.classList.add("in-game");
      gameView.classList.add("active");
      gameView.setAttribute("aria-hidden", "false");
      game.startLevel(currentLevelId);
      playChime(680);
    }

    function exitGameView() {
      game.stop();
      resultModal.classList.remove("open");
      gameView.classList.remove("active");
      gameView.setAttribute("aria-hidden", "true");
      document.body.classList.remove("in-game");
      showView("levels");
    }

    // Button & Navigation Wiring
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => showView(btn.dataset.nav));
    });
    document.getElementById("play-l1-btn").addEventListener("click", () => startLevel(1));
    document.getElementById("levels-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-launch]");
      if (btn && !btn.disabled) startLevel(btn.dataset.launch);
    });
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeFilter = chip.dataset.filter;
        document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        renderLevels();
        playChime(540);
      });
    });

    const toggleMute = () => {
      state.audio = !state.audio;
      saveState(state);
      updateProgressUI();
      if (state.audio) playChime(660);
    };

    document.getElementById("audio-toggle").addEventListener("click", toggleMute);
    document.getElementById("game-mute-btn").addEventListener("click", toggleMute);
    document.getElementById("motion-toggle").addEventListener("click", () => {
      state.motion = !state.motion;
      saveState(state);
      updateProgressUI();
    });
    document.getElementById("reset-btn").addEventListener("click", () => {
      if (confirm("Reset all cleared levels, best times, and preferences?")) {
        state.cleared = [];
        state.bestTimes = {};
        state.audio = true;
        state.motion = true;
        saveState(state);
        updateProgressUI();
        renderLevels();
      }
    });

    document.getElementById("game-back-btn").addEventListener("click", exitGameView);
    document.getElementById("game-restart-btn").addEventListener("click", () => {
      resultModal.classList.remove("open");
      game.restart();
    });
    document.getElementById("test-win-btn").addEventListener("click", () => {
      game._endGame("win");
    });
    document.getElementById("test-lose-btn").addEventListener("click", () => {
      game._endGame("lose");
    });
    document.getElementById("result-levels-btn").addEventListener("click", exitGameView);
    document.getElementById("result-retry-btn").addEventListener("click", () => {
      resultModal.classList.remove("open");
      game.restart();
    });
    document.getElementById("result-next-btn").addEventListener("click", () => {
      startLevel(Math.min(CATALOG.length, currentLevelId + 1));
    });

    // Global mute shortcut (M) while playing
    document.addEventListener("keydown", (e) => {
      if (gameView.classList.contains("active") && (e.key === "m" || e.key === "M")) {
        toggleMute();
      }
    });

    // Ambient homepage background canvas
    const amb = document.getElementById("ambient-canvas");
    if (amb) {
      const actx = amb.getContext("2d");
      let parts = [];
      const resizeAmb = () => {
        amb.width = window.innerWidth;
        amb.height = window.innerHeight;
      };
      resizeAmb();
      parts = Array.from({ length: 30 }, () => ({
        x: Math.random() * amb.width,
        y: Math.random() * amb.height,
        r: 1 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -0.15 - Math.random() * 0.25,
        warm: Math.random() > 0.45,
        alpha: 0.16 + Math.random() * 0.36
      }));
      const tickAmb = () => {
        actx.clearRect(0, 0, amb.width, amb.height);
        for (const p of parts) {
          if (state.motion) {
            p.x += p.vx;
            p.y += p.vy;
            if (p.y < -10) { p.y = amb.height + 10; p.x = Math.random() * amb.width; }
            if (p.x < -10) p.x = amb.width + 10;
            if (p.x > amb.width + 10) p.x = -10;
          }
          actx.beginPath();
          actx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          actx.fillStyle = p.warm
            ? `rgba(255, 148, 77, ${p.alpha})`
            : `rgba(56, 189, 248, ${p.alpha})`;
          actx.fill();
        }
        requestAnimationFrame(tickAmb);
      };
      window.addEventListener("resize", resizeAmb);
      tickAmb();
    }

    window.Halcyon.app = { game, startLevel, exitGameView, showView };
    updateProgressUI();
    renderLevels();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
