/* ==========================================================
   Halcyon Thermopile — Phase 7: Game Setup & Core Loop
   Helpers: clamp, dist, circleRectCollide, resolveCircleRect
   Class: ThermopileGame
   ========================================================== */

(function () {
  "use strict";

  // Math & Collision Helpers
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function circleRectCollide(cx, cy, r, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  function resolveCircleRect(circle, rect) {
    const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
    const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const dSq = dx * dx + dy * dy;

    if (dSq >= circle.r * circle.r) return false;

    const d = Math.sqrt(dSq);
    if (d > 0.0001) {
      const overlap = circle.r - d;
      circle.x += (dx / d) * overlap;
      circle.y += (dy / d) * overlap;
    } else {
      // Center is inside the rectangle; push out along shortest axis
      const leftPen = Math.abs(circle.x - rect.x);
      const rightPen = Math.abs(rect.x + rect.w - circle.x);
      const topPen = Math.abs(circle.y - rect.y);
      const bottomPen = Math.abs(rect.y + rect.h - circle.y);
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
      if (minPen === leftPen) circle.x = rect.x - circle.r;
      else if (minPen === rightPen) circle.x = rect.x + rect.w + circle.r;
      else if (minPen === topPen) circle.y = rect.y - circle.r;
      else circle.y = rect.y + rect.h + circle.r;
    }
    return true;
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  class ThermopileGame {
    constructor(options = {}) {
      this.canvas = options.canvas || document.getElementById("game-canvas");
      this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
      this.callbacks = {
        onHudUpdate: options.onHudUpdate || (() => {}),
        onWin: options.onWin || (() => {}),
        onLose: options.onLose || (() => {}),
        onExit: options.onExit || (() => {}),
        onHint: options.onHint || (() => {})
      };

      this.levelDef = null;
      this.state = null;
      this.running = false;
      this.rafId = null;
      this.lastTs = 0;

      this.keys = new Set();
      this.moveTarget = null;
      this.pendingTarget = null;
      this.particles = [];
      this.bolts = [];
      this.floatingTexts = [];
      this.ripples = [];
      this.lastPrompt = "";

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._loop = this._loop.bind(this);

      this._bindEvents();
    }

    _bindEvents() {
      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      if (this.canvas) {
        this.canvas.addEventListener("pointerdown", this._onPointerDown);
      }
    }

    destroy() {
      this.stop();
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      if (this.canvas) {
        this.canvas.removeEventListener("pointerdown", this._onPointerDown);
      }
    }

    _handleKeyDown(e) {
      if (!this.running || !this.state) return;
      const k = e.key.toLowerCase();

      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
        e.preventDefault();
      }

      if (k === "r") {
        this.restart();
        return;
      }
      if (k === "escape") {
        this.stop();
        this.callbacks.onExit();
        return;
      }
      if (k === " " || k === "e") {
        this.interactNearest();
        return;
      }

      this.keys.add(k);
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        this.moveTarget = null;
      }
    }

    _handleKeyUp(e) {
      this.keys.delete(e.key.toLowerCase());
    }

    _handlePointerDown(e) {
      if (!this.running || !this.state || !this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.state.width / rect.width;
      const scaleY = this.state.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      this.moveTarget = { x: clamp(x, 30, this.state.width - 30), y: clamp(y, 30, this.state.height - 30) };
      this._spawnRipple(x, y, this.state.phase === "expansion" ? "#f59e0b" : "#38bdf8");

      // Quick interact if clicking directly on an object
      const clickedObj = this._findObjectAt(x, y);
      if (clickedObj) {
        this.pendingTarget = clickedObj;
        this._resolvePendingTarget();
      } else {
        this.pendingTarget = null;
        if (dist(this.state.player.x, this.state.player.y, x, y) < 58) {
          this.interactNearest();
        }
      }
    }

    startLevel(levelId) {
      const levels = (window.Halcyon && window.Halcyon.LEVEL_DATA) || [];
      const found = levels.find((l) => l.id === Number(levelId)) || levels[0];
      if (!found) return false;

      this.levelDef = cloneData(found);
      this.state = {
        levelId: this.levelDef.id,
        name: this.levelDef.name,
        width: this.levelDef.width,
        height: this.levelDef.height,
        timeLeft: this.levelDef.timeLimit,
        phaseDuration: this.levelDef.phaseDuration || 8,
        cycleTime: 0,
        phase: "expansion",
        phaseProgress: 0,
        ended: false,
        player: {
          x: this.levelDef.playerStart.x,
          y: this.levelDef.playerStart.y,
          r: 16,
          speed: 220,
          rigHeat: 68,
          carryingEmber: false,
          invuln: 0
        },
        walls: cloneData(this.levelDef.walls),
        embers: cloneData(this.levelDef.embers).map((em) => ({ ...em, collected: false })),
        thermopiles: cloneData(this.levelDef.thermopiles).map((tp) => ({
          ...tp,
          hotCharged: 0,
          coldCharged: 0
        })),
        doors: cloneData(this.levelDef.doors),
        eddies: cloneData(this.levelDef.eddies).map((ed) => ({ ...ed, targetIdx: 1 })),
        exit: cloneData(this.levelDef.exit)
      };

      this.keys.clear();
      this.moveTarget = null;
      this.pendingTarget = null;
      this.particles = [];
      this.bolts = [];
      this.floatingTexts = [];
      this.ripples = [];
      this.lastPrompt = "";
      this.lastTs = 0;

      if (this.canvas) {
        this.canvas.width = this.state.width;
        this.canvas.height = this.state.height;
      }

      this.callbacks.onHint(this.levelDef.hint || "");
      this.running = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = requestAnimationFrame(this._loop);
      return true;
    }

    restart() {
      if (this.levelDef) {
        this.startLevel(this.levelDef.id);
      }
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    // Phase 8: Player Actions
    _findObjectAt(x, y) {
      if (!this.state) return null;
      for (const em of this.state.embers) {
        if (!em.collected && dist(x, y, em.x, em.y) <= 28) {
          return { kind: "ember", ref: em, x: em.x, y: em.y };
        }
      }
      for (const tp of this.state.thermopiles) {
        if (dist(x, y, tp.hotNode.x, tp.hotNode.y) <= tp.hotNode.radius + 14) {
          return { kind: "hot", ref: tp, node: tp.hotNode, x: tp.hotNode.x, y: tp.hotNode.y };
        }
        if (dist(x, y, tp.coldNode.x, tp.coldNode.y) <= tp.coldNode.radius + 14) {
          return { kind: "cold", ref: tp, node: tp.coldNode, x: tp.coldNode.x, y: tp.coldNode.y };
        }
      }
      return null;
    }

    _findNearestInteractable(maxDist = 66) {
      if (!this.state) return null;
      const p = this.state.player;
      let best = null;
      let bestD = maxDist;

      for (const em of this.state.embers) {
        if (em.collected) continue;
        const d = dist(p.x, p.y, em.x, em.y);
        if (d < bestD) {
          bestD = d;
          best = { kind: "ember", ref: em, x: em.x, y: em.y };
        }
      }

      for (const tp of this.state.thermopiles) {
        const dHot = dist(p.x, p.y, tp.hotNode.x, tp.hotNode.y) - tp.hotNode.radius * 0.5;
        if (dHot < bestD) {
          bestD = dHot;
          best = { kind: "hot", ref: tp, node: tp.hotNode, x: tp.hotNode.x, y: tp.hotNode.y };
        }
        const dCold = dist(p.x, p.y, tp.coldNode.x, tp.coldNode.y) - tp.coldNode.radius * 0.5;
        if (dCold < bestD) {
          bestD = dCold;
          best = { kind: "cold", ref: tp, node: tp.coldNode, x: tp.coldNode.x, y: tp.coldNode.y };
        }
      }

      return best;
    }

    interactNearest() {
      const target = this._findNearestInteractable(72);
      if (target) {
        return this._performInteract(target);
      }
      return false;
    }

    interact() {
      return this.interactNearest();
    }

    _performInteract(target) {
      if (!this.state || this.state.ended || !target) return false;
      const p = this.state.player;
      const sound = window.Halcyon && window.Halcyon.sound;
      const isExpansion = this.state.phase === "expansion";
      const isContraction = this.state.phase === "contraction";

      if (target.kind === "ember") {
        const em = target.ref;
        if (em.collected) return false;
        em.collected = true;
        p.carryingEmber = true;
        p.rigHeat = clamp(p.rigHeat + 24, 0, 100);
        this._spawnParticles(em.x, em.y, "#ff7a3d", 14);
        this._spawnFloatingText(em.x, em.y - 18, "+24 HEAT", "#fde68a");
        if (sound) sound.playHarvest();
        return true;
      }

      if (target.kind === "hot") {
        const tp = target.ref;
        if (p.rigHeat <= 0) return false;
        const spend = Math.min(20, p.rigHeat);
        const multiplier = isExpansion ? 1.35 : 1.0;
        p.rigHeat = clamp(p.rigHeat - spend, 0, 100);
        tp.hotCharged = clamp(tp.hotCharged + 40 * multiplier, 0, 100);
        this._spawnParticles(target.x, target.y, "#ff7a3d", 12);
        this._spawnFloatingText(
          target.x,
          target.y - 24,
          isExpansion ? "1.35x HOT!" : "HOT +",
          "#fdba74"
        );
        if (sound) sound.playChargeHot();
        this._checkThermopileSurge(tp);
        return true;
      }

      if (target.kind === "cold") {
        const tp = target.ref;
        const chillMultiplier = isContraction ? 1.35 : 1.0;
        tp.coldCharged = clamp(tp.coldCharged + 40 * chillMultiplier, 0, 100);
        p.rigHeat = clamp(p.rigHeat - 10 * chillMultiplier, 0, 100);
        this._spawnParticles(target.x, target.y, "#38bdf8", 12);
        this._spawnFloatingText(
          target.x,
          target.y - 24,
          isContraction ? "1.35x CHILL!" : "CHILL +",
          "#7dd3fc"
        );
        if (sound) sound.playChillCold();
        this._checkThermopileSurge(tp);
        return true;
      }

      return false;
    }

    _checkThermopileSurge(tp) {
      if (tp.hotCharged >= 100 && tp.coldCharged >= 100) {
        tp.hotCharged = 0;
        tp.coldCharged = 0;
        const sound = window.Halcyon && window.Halcyon.sound;
        if (sound) sound.playSurge();

        const nextDoor = this.state.doors.find((d) => !d.open);
        if (nextDoor) {
          nextDoor.powered += 1;
          const midX = (tp.hotNode.x + tp.coldNode.x) * 0.5;
          const midY = (tp.hotNode.y + tp.coldNode.y) * 0.5;
          this._spawnBolt(midX, midY, nextDoor.x + nextDoor.w / 2, nextDoor.y + nextDoor.h / 2, "#f59e0b");
          this._spawnFloatingText(midX, midY - 12, "SURGE!", "#fde68a");
          this._spawnParticles(nextDoor.x + nextDoor.w / 2, nextDoor.y + nextDoor.h / 2, "#f59e0b", 16);

          if (nextDoor.powered >= nextDoor.surgesRequired) {
            nextDoor.open = true;
            this._spawnFloatingText(nextDoor.x + nextDoor.w / 2, nextDoor.y - 10, "DOOR OPEN!", "#5eead4");
            if (sound) sound.playDoorOpen();
          }
        }
      }
    }

    // Phase 10: Effects, Pending Target, Prompt & HUD Sync
    _resolvePendingTarget() {
      if (!this.pendingTarget || !this.state || this.state.ended) return false;
      const p = this.state.player;
      const t = this.pendingTarget;
      const range = t.node ? t.node.radius + 42 : 52;
      if (dist(p.x, p.y, t.x, t.y) <= range) {
        this.pendingTarget = null;
        this.moveTarget = null;
        return this._performInteract(t);
      }
      return false;
    }

    _updatePrompt() {
      if (!this.state || this.state.ended) return;
      const nearest = this._findNearestInteractable(78);
      let prompt = this.levelDef ? this.levelDef.hint : "";
      if (nearest) {
        if (nearest.kind === "ember") {
          prompt = "Press E / Space (or click) to harvest heat from Ember (+24).";
        } else if (nearest.kind === "hot") {
          prompt = this.state.phase === "expansion"
            ? "Press E / Space to charge HOT node (1.35× Expansion bonus!)."
            : "Press E / Space to charge HOT node.";
        } else if (nearest.kind === "cold") {
          prompt = this.state.phase === "contraction"
            ? "Press E / Space to chill COLD node (1.35× Contraction bonus!)."
            : "Press E / Space to chill COLD node.";
        }
      }
      if (prompt !== this.lastPrompt) {
        this.lastPrompt = prompt;
        this.callbacks.onHint(prompt);
      }
    }

    _endGame(outcome) {
      if (!this.state || this.state.ended) return;
      this.state.ended = true;
      const p = this.state.player;
      const sound = window.Halcyon && window.Halcyon.sound;
      if (outcome === "win") {
        this._spawnParticles(p.x, p.y, "#2dd4bf", 28);
        if (sound) sound.playWin();
        this._syncHud();
        this.callbacks.onWin(this._hudSnapshot());
      } else {
        this._spawnParticles(p.x, p.y, "#fb7185", 24);
        if (sound) sound.playLose();
        this._syncHud();
        this.callbacks.onLose(this._hudSnapshot());
      }
    }

    _syncHud() {
      this.callbacks.onHudUpdate(this._hudSnapshot());
    }

    _spawnParticles(x, y, color = "#38bdf8", count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8
        });
      }
    }

    _spawnBolt(x1, y1, x2, y2, color = "#f59e0b") {
      const pts = [];
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const jx = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 26;
        const jy = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 26;
        pts.push({ x: x1 + (x2 - x1) * t + jx, y: y1 + (y2 - y1) * t + jy });
      }
      this.bolts.push({ pts, color, life: 0.36, maxLife: 0.36 });
    }

    _spawnFloatingText(x, y, text, color = "#fde68a") {
      this.floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    }

    _spawnRipple(x, y, color = "#38bdf8") {
      this.ripples.push({ x, y, r: 6, maxR: 38, color, life: 0.42, maxLife: 0.42 });
    }

    _updateEffects(dt) {
      this.particles = this.particles.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.95;
        pt.vy *= 0.95;
        pt.life -= dt;
        return pt.life > 0;
      });
      this.bolts = this.bolts.filter((b) => (b.life -= dt) > 0);
      this.floatingTexts = this.floatingTexts.filter((ft) => {
        ft.y -= 34 * dt;
        ft.life -= dt;
        return ft.life > 0;
      });
      this.ripples = this.ripples.filter((rp) => {
        rp.life -= dt;
        const prog = 1 - rp.life / rp.maxLife;
        rp.r = 6 + (rp.maxR - 6) * prog;
        return rp.life > 0;
      });
    }

    _loop(ts) {
      if (!this.running) return;
      if (!this.lastTs) this.lastTs = ts;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;

      this._update(dt);
      this._render();

      this.rafId = requestAnimationFrame(this._loop);
    }

    update(dt) {
      this._update(dt);
    }

    _update(dt) {
      const s = this.state;
      if (!s || s.ended) return;

      // 1. Cycle timer & Expansion / Contraction phase shift
      const prevPhase = s.phase;
      s.cycleTime += dt;
      const norm = (s.cycleTime % s.phaseDuration) / s.phaseDuration;
      s.phase = norm < 0.5 ? "expansion" : "contraction";
      s.phaseProgress = s.phase === "expansion" ? norm / 0.5 : (norm - 0.5) / 0.5;

      if (s.phase !== prevPhase && window.Halcyon && window.Halcyon.sound) {
        window.Halcyon.sound.playPhaseShift(s.phase === "expansion");
      }

      // 2. Moon-tide countdown timer (e.g. Level 2 95s timer)
      s.timeLeft = Math.max(0, s.timeLeft - dt);
      if (s.timeLeft <= 0) {
        s.ended = true;
        this.callbacks.onLose(this._hudSnapshot());
        return;
      }

      // 3. Cool uncollected embers slowly over time (faster during Contraction)
      const coolRate = s.phase === "contraction" ? 2.4 : 0.9;
      for (const em of s.embers) {
        if (!em.collected) {
          em.heat = Math.max(0, (em.heat ?? 100) - coolRate * dt);
        }
      }

      // 4. Create surge from temperature difference between Hot and Cold nodes
      for (const tp of s.thermopiles) {
        const delta = Math.abs(tp.hotCharged - tp.coldCharged);
        if (tp.hotCharged >= 100 && tp.coldCharged >= 100) {
          this._checkThermopileSurge(tp);
        } else if (delta >= 95 && (tp.hotCharged >= 95 || tp.coldCharged >= 95)) {
          // Strong temperature difference slowly bleeds energy into the opposite side
          if (tp.hotCharged > tp.coldCharged) {
            tp.coldCharged = Math.min(100, tp.coldCharged + 18 * dt);
          } else {
            tp.hotCharged = Math.min(100, tp.hotCharged + 18 * dt);
          }
        }
      }

      // 5. Player movement (WASD / Arrows / Click target)
      const p = s.player;
      let vx = 0;
      let vy = 0;
      if (this.keys.has("w") || this.keys.has("arrowup")) vy -= 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) vy += 1;
      if (this.keys.has("a") || this.keys.has("arrowleft")) vx -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) vx += 1;

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        p.x += (vx / len) * p.speed * dt;
        p.y += (vy / len) * p.speed * dt;
      } else if (this.moveTarget) {
        const d = dist(p.x, p.y, this.moveTarget.x, this.moveTarget.y);
        if (d > 4) {
          const step = Math.min(d, p.speed * dt);
          p.x += ((this.moveTarget.x - p.x) / d) * step;
          p.y += ((this.moveTarget.y - p.y) / d) * step;
        } else {
          this.moveTarget = null;
        }
      }

      // Collide with walls and closed doors
      for (const w of s.walls) resolveCircleRect(p, w);
      for (const d of s.doors) {
        if (!d.open) resolveCircleRect(p, d);
      }

      // 6. Move patrolling eddies (knockback + heat loss)
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      for (const ed of s.eddies) {
        const target = ed.path[ed.targetIdx % ed.path.length];
        const d = dist(ed.x, ed.y, target.x, target.y);
        if (d < 4) {
          ed.targetIdx = (ed.targetIdx + 1) % ed.path.length;
        } else {
          const step = Math.min(d, ed.speed * dt);
          ed.x += ((target.x - ed.x) / d) * step;
          ed.y += ((target.y - ed.y) / d) * step;
        }

        const hitDist = dist(p.x, p.y, ed.x, ed.y);
        if (p.invuln <= 0 && hitDist < p.r + ed.radius - 4) {
          p.invuln = 0.85;
          p.rigHeat = Math.max(0, p.rigHeat - 14);

          // Apply knockback away from eddy center
          const nx = hitDist > 0.001 ? (p.x - ed.x) / hitDist : 1;
          const ny = hitDist > 0.001 ? (p.y - ed.y) / hitDist : 0;
          p.x = clamp(p.x + nx * 38, 36, s.width - 36);
          p.y = clamp(p.y + ny * 38, 36, s.height - 36);
          for (const w of s.walls) resolveCircleRect(p, w);
          for (const dr of s.doors) {
            if (!dr.open) resolveCircleRect(p, dr);
          }

          if (window.Halcyon && window.Halcyon.sound) {
            window.Halcyon.sound.playEddyHit();
          }
        }
      }

      // 7. Check lose condition (rig heat depleted)
      if (p.rigHeat <= 0) {
        this._endGame("lose");
        return;
      }

      // 8. Check win condition (reach exit)
      if (dist(p.x, p.y, s.exit.x, s.exit.y) < p.r + s.exit.radius) {
        this._endGame("win");
        return;
      }

      this._resolvePendingTarget();
      this._updateEffects(dt);
      this._updatePrompt();
      this._syncHud();
    }

    _hudSnapshot() {
      const s = this.state;
      const doorsOpen = s.doors.filter((d) => d.open).length;
      return {
        levelId: s.levelId,
        name: s.name,
        phase: s.phase,
        phaseProgress: s.phaseProgress,
        rigHeat: s.player.rigHeat,
        doorsOpen,
        doorsTotal: s.doors.length,
        timeLeft: s.timeLeft
      };
    }

    _render() {
      const ctx = this.ctx;
      const s = this.state;
      if (!ctx || !s) return;

      const isExp = s.phase === "expansion";
      ctx.fillStyle = isExp ? "#0c1922" : "#071622";
      ctx.fillRect(0, 0, s.width, s.height);

      // Subtle grid
      ctx.strokeStyle = "rgba(56, 189, 248, 0.055)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= s.width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, s.height);
        ctx.stroke();
      }
      for (let y = 0; y <= s.height; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s.width, y);
        ctx.stroke();
      }

      // Walls
      ctx.fillStyle = "#162d3c";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 1.5;
      for (const w of s.walls) {
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      // Doors
      for (const d of s.doors) {
        if (d.open) continue;
        ctx.fillStyle = "rgba(245, 158, 11, 0.3)";
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2;
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.strokeRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = "#fde68a";
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${d.powered}/${d.surgesRequired}`, d.x + d.w / 2, d.y + d.h / 2 + 4);
      }

      // Thermopile nodes
      for (const tp of s.thermopiles) {
        for (const [node, color, val] of [
          [tp.hotNode, "#ff7a3d", tp.hotCharged],
          [tp.coldNode, "#38bdf8", tp.coldCharged]
        ]) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
          ctx.fillStyle = val >= 100 ? color : "rgba(12, 28, 38, 0.9)";
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.fillStyle = "#e8f4f8";
          ctx.font = "700 10px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(node.label, node.x, node.y + 4);
        }
      }

      // Embers
      for (const em of s.embers) {
        if (em.collected) continue;
        ctx.beginPath();
        ctx.arc(em.x, em.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = "#ff7a3d";
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Exit
      ctx.beginPath();
      ctx.arc(s.exit.x, s.exit.y, s.exit.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(45, 212, 191, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#5eead4";
      ctx.font = "700 12px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", s.exit.x, s.exit.y + 4);

      // Eddies
      for (const ed of s.eddies) {
        ctx.save();
        ctx.translate(ed.x, ed.y);
        ctx.rotate(s.cycleTime * 2.5);
        ctx.beginPath();
        ctx.arc(0, 0, ed.radius, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // Player
      const p = s.player;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.invuln > 0 ? "#fda4af" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = isExp ? "#f59e0b" : "#38bdf8";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Phase 10: Click ripples
      for (const rp of this.ripples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Phase 10: Lightning bolts
      for (const b of this.bolts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        b.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.restore();
      }

      // Phase 10: Particles
      for (const pt of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Phase 10: Floating text
      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.font = "700 13px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  window.Halcyon = window.Halcyon || {};
  window.Halcyon.math = { clamp, dist, circleRectCollide, resolveCircleRect };
  window.Halcyon.ThermopileGame = ThermopileGame;
})();
