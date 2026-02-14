/**
 * GameState – Centralized reactive state store
 *
 * Manages all core game state (XP, level, difficulty, progression).
 * Uses observer pattern: systems subscribe to state changes and react automatically.
 *
 * Events emitted:
 *   - 'xpChanged'    { xp, xpToNextLevel, progress }
 *   - 'levelUp'      { level, previousLevel }
 *   - 'pigeonCollected' { total, count, baseXP, comboMultiplier, rarity }
 *   - 'comboChanged' { combo, isMaxCombo }
 *   - 'difficultyChanged' { difficulty }
 *   - 'phaseChanged' { phase }
 *   - 'playerDamaged' { damage, currentHealth, maxHealth, percentage }
 *   - 'playerHealed' { heal, currentHealth, maxHealth, percentage }
 *   - 'playerDied' { finalHealth }
 *
 * Usage:
 *   const state = new GameState();
 *   state.on('levelUp', ({ level }) => console.log('Level up!', level));
 *   state.addXP(100);
 */

export class GameState {
  constructor() {
    // ── Core progression ──
    this._xp = 0;
    this._level = 1;
    this._totalPigeons = 0;

    // ── Difficulty scaling ──
    this._difficulty = 1;

    // ── Combo system ──
    this._comboMultiplier = 1; // Current combo multiplier (managed by ComboSystem)

    // ── Difficulty config (managed by DifficultySystem) ──
    this.difficultyConfig = null; // Will be set by DifficultySystem

    // ── Game phase (menu, playing, paused, gameOver) ──
    this._phase = 'menu';

    // ── Observer map: eventName → Set of callbacks ──
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();

    // ── XP thresholds for leveling (data-driven as per master prompt) ──
    // Progressive curve: [5, 20, 60, 160, ...]
    this.xpCurve = [5, 20, 60, 160, 400, 1000, 2500, 6000, 15000, 40000];
  }

  // ────────────────────────────────────────────────────
  // Observer pattern
  // ────────────────────────────────────────────────────

  /**
   * Subscribe to a state change event.
   * @param {string} event - Event name ('xpChanged', 'levelUp', etc.)
   * @param {Function} callback - Handler to invoke when event fires
   * @returns {Function} Unsubscribe function
   */
  on(event, callback) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, new Set());
    }
    this._listeners.get(event).add(callback);

    // Return unsubscribe function for easy cleanup
    return () => this.off(event, callback);
  }

  /**
   * Unsubscribe from an event.
   * @param {string} event
   * @param {Function} callback
   */
  off(event, callback) {
    const listeners = this._listeners.get(event);
    if (listeners) {
      listeners.delete(callback);
    }
  }

  /**
   * Emit an event to all subscribers.
   * @param {string} event
   * @param {*} data
   */
  emit(event, data) {
    const listeners = this._listeners.get(event);
    if (!listeners) return;

    for (const callback of listeners) {
      try {
        callback(data);
      } catch (error) {
        console.error(`[GameState] Error in "${event}" listener:`, error);
      }
    }
  }

  // ────────────────────────────────────────────────────
  // XP & Leveling
  // ────────────────────────────────────────────────────

  /**
   * Add XP and automatically handle level-ups.
   * @param {number} amount - Base XP to add (will be multiplied by combo)
   */
  addXP(amount) {
    if (amount <= 0) return;

    // Apply combo multiplier
    const multipliedAmount = amount * this._comboMultiplier;
    this._xp += multipliedAmount;

    // Check for level-ups (can level multiple times in one call)
    let leveled = false;
    while (this._xp >= this.xpToNextLevel && this._level < this.maxLevel) {
      this._xp -= this.xpToNextLevel;
      const previousLevel = this._level;
      this._level++;
      leveled = true;

      this.emit('levelUp', {
        level: this._level,
        previousLevel,
      });
    }

    // Cap XP at current level max if at final level
    if (this._level >= this.maxLevel) {
      this._xp = Math.min(this._xp, this.xpToNextLevel);
    }

    // Always emit xpChanged (even if no level-up)
    this.emit('xpChanged', {
      xp: this._xp,
      xpToNextLevel: this.xpToNextLevel,
      progress: this.xpProgress,
    });
  }

  /**
   * XP required to reach next level.
   * @returns {number}
   */
  get xpToNextLevel() {
    const index = this._level - 1;
    return this.xpCurve[index] ?? this.xpCurve[this.xpCurve.length - 1];
  }

  /**
   * XP progress as a 0-1 normalized value.
   * @returns {number}
   */
  get xpProgress() {
    return Math.min(this._xp / this.xpToNextLevel, 1);
  }

  /**
   * Maximum attainable level (curve length + 1).
   * @returns {number}
   */
  get maxLevel() {
    return this.xpCurve.length + 1;
  }

  // ────────────────────────────────────────────────────
  // Pigeon tracking
  // ────────────────────────────────────────────────────

  /**
   * Increment total pigeons collected.
   * @param {number} count - How many pigeons collected (default 1)
   * @param {number} baseXP - Base XP value before combo multiplier
   * @param {string} rarity - Pigeon rarity ('normal', 'rare', 'epic')
   */
  collectPigeon(count = 1, baseXP = 0, rarity = 'normal') {
    this._totalPigeons += count;
    this.emit('pigeonCollected', {
      total: this._totalPigeons,
      count,
      baseXP,
      comboMultiplier: this._comboMultiplier,
      rarity,
    });
  }

  // ────────────────────────────────────────────────────
  // Difficulty
  // ────────────────────────────────────────────────────

  /**
   * Set difficulty multiplier (1 = base, higher = harder).
   * @param {number} value
   */
  set difficulty(value) {
    if (this._difficulty === value) return;
    this._difficulty = value;
    this.emit('difficultyChanged', { difficulty: value });
  }

  get difficulty() {
    return this._difficulty;
  }

  /**
   * Set combo multiplier (managed by ComboSystem).
   * @param {number} value
   */
  set comboMultiplier(value) {
    this._comboMultiplier = Math.max(1, value);
  }

  get comboMultiplier() {
    return this._comboMultiplier;
  }

  // ────────────────────────────────────────────────────
  // Game phase
  // ────────────────────────────────────────────────────

  /**
   * Set game phase ('menu', 'playing', 'paused', 'gameOver').
   * @param {string} phase
   */
  setPhase(phase) {
    if (this._phase === phase) return;
    const previousPhase = this._phase;
    this._phase = phase;
    this.emit('phaseChanged', { phase, previousPhase });
  }

  get phase() {
    return this._phase;
  }

  // ────────────────────────────────────────────────────
  // Getters (read-only access to core state)
  // ────────────────────────────────────────────────────

  get xp() {
    return this._xp;
  }

  get level() {
    return this._level;
  }

  get totalPigeons() {
    return this._totalPigeons;
  }

  // ────────────────────────────────────────────────────
  // Reset (for restart / new game)
  // ────────────────────────────────────────────────────

  /**
   * Reset all state to initial values (keeps listeners intact).
   */
  reset() {
    this._xp = 0;
    this._level = 1;
    this._totalPigeons = 0;
    this._difficulty = 1;
    this._phase = 'menu';

    // Emit all change events so systems can reset their UI/state
    this.emit('xpChanged', {
      xp: this._xp,
      xpToNextLevel: this.xpToNextLevel,
      progress: 0,
    });
    this.emit('difficultyChanged', { difficulty: 1 });
    this.emit('phaseChanged', { phase: 'menu', previousPhase: null });
  }
}
