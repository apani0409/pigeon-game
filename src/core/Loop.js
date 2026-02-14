/**
 * Core Game Loop
 *
 * Drives the entire game via requestAnimationFrame.
 * Systems are registered dynamically and must implement update(deltaTime).
 *
 * Features:
 *   - Precise delta-time calculation (seconds).
 *   - Pause / resume support.
 *   - Dynamic system registration & removal.
 *   - Time-scale modifier (slow-motion / fast-forward ready).
 *   - Frame-count tracking (useful for debugging & future netcode).
 *
 * Usage:
 *   const loop = new Loop();
 *   loop.register(mySystem);   // mySystem.update(dt) will be called
 *   loop.start();
 */

export class Loop {
  /** @param {{ maxDeltaTime?: number, timeScale?: number }} options */
  constructor({ maxDeltaTime = 0.1, timeScale = 1 } = {}) {
    /** @type {Set<{ update(dt: number): void }>} */
    this._systems = new Set();

    /** requestAnimationFrame handle – null when stopped */
    this._rafId = null;

    /** Timestamp of the previous frame (ms) */
    this._lastTime = 0;

    /** Cumulative frame counter */
    this.frame = 0;

    /** Seconds elapsed since start (affected by timeScale & pause) */
    this.elapsed = 0;

    /** Running state */
    this._running = false;

    /** Paused state – raf keeps ticking but systems don't update */
    this._paused = false;

    /**
     * Clamp individual frame delta to this ceiling (seconds).
     * Prevents huge jumps when the tab loses focus.
     */
    this.maxDeltaTime = maxDeltaTime;

    /**
     * Multiplier applied to deltaTime before it reaches systems.
     * 1 = normal, <1 = slow-motion, >1 = fast-forward.
     */
    this.timeScale = timeScale;

    // Bind the tick so we can cleanly pass it to rAF
    this._tick = this._tick.bind(this);
  }

  // ──────────────────────────────── System management

  /**
   * Register a system. It must expose an update(deltaTime) method.
   * @param {{ update(dt: number): void }} system
   */
  register(system) {
    if (typeof system?.update !== 'function') {
      throw new Error(
        `Loop.register: system must implement update(deltaTime). Received: ${system}`
      );
    }
    this._systems.add(system);
    return this; // allow chaining
  }

  /**
   * Remove a previously registered system.
   * @param {{ update(dt: number): void }} system
   */
  unregister(system) {
    this._systems.delete(system);
    return this;
  }

  // ──────────────────────────────── Lifecycle

  /** Start (or restart) the loop. */
  start() {
    if (this._running) return;
    this._running = true;
    this._paused = false;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._tick);
  }

  /** Fully stop the loop and reset timing state. */
  stop() {
    if (!this._running) return;
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  /** Pause – rAF keeps running but systems receive no updates. */
  pause() {
    this._paused = true;
  }

  /** Resume from pause. */
  resume() {
    if (!this._paused) return;
    this._paused = false;
    // Reset lastTime so we don't get a huge delta spike
    this._lastTime = performance.now();
  }

  /** @returns {boolean} */
  get running() {
    return this._running;
  }

  /** @returns {boolean} */
  get paused() {
    return this._paused;
  }

  // ──────────────────────────────── Internal tick

  /**
   * The heart of the loop – called every frame by rAF.
   * @param {number} now  High-resolution timestamp (ms)
   */
  _tick(now) {
    if (!this._running) return;

    // Schedule next frame immediately so timing stays tight
    this._rafId = requestAnimationFrame(this._tick);

    // Raw delta in seconds
    let dt = (now - this._lastTime) / 1000;
    this._lastTime = now;

    // Clamp to prevent spiral-of-death after tab-away
    if (dt > this.maxDeltaTime) dt = this.maxDeltaTime;

    // If paused we still tick rAF (so resume is instant) but skip updates
    if (this._paused) return;

    // Apply time scale
    dt *= this.timeScale;

    this.elapsed += dt;
    this.frame++;

    // Update every registered system
    for (const system of this._systems) {
      try {
        system.update(dt);
      } catch (error) {
        // Identify the failing system (try multiple fallbacks)
        const systemName = system.constructor?.name || system.name || 'UnknownSystem';
        console.error(`[Loop] System "${systemName}" crashed and has been disabled:`, error);
        
        // Auto-unregister to prevent repeated crashes
        this._systems.delete(system);
      }
    }
  }
}
