/**
 * DifficultySystem – Dynamic difficulty scaling
 *
 * Responsibilities:
 *   - Calculate difficulty parameters based on player level
 *   - Update GameState.difficultyConfig
 *   - Notify other systems (PigeonSystem) of config changes
 *   - Smooth, data-driven scaling (no hardcoded per-level logic)
 *
 * Does NOT:
 *   - Directly mutate other systems
 *   - Handle spawning (future SpawnSystem)
 *   - Control AI behaviors directly
 *
 * Depends on:
 *   - GameState (listen to levelUp, store config)
 *
 * Usage:
 *   const difficulty = new DifficultySystem(gameState, pigeonSystem);
 *   // Auto-updates on level up
 */

export class DifficultySystem {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {import('./PigeonSystem.js').PigeonSystem} pigeonSystem
   */
  constructor(gameState, pigeonSystem = null) {
    this.state = gameState;
    this.pigeonSystem = pigeonSystem;

    // ── Scaling curves (data-driven) ──
    this.curves = {
      // Spawn rate: pigeons per second (increases with level)
      spawnRate: {
        base: 0.5,        // Level 1: 0.5 pigeons/sec
        increment: 0.15,  // +0.15 per level
        max: 3.0,         // Cap at 3/sec
      },

      // Speed multiplier (how fast pigeons move)
      speedMultiplier: {
        base: 1.0,        // Level 1: normal speed
        increment: 0.08,  // +8% per level
        max: 2.5,         // Cap at 2.5x speed
      },

      // Flee distance (how far they detect player)
      fleeDistance: {
        base: 8,          // Level 1: 8 units
        increment: 0.5,   // +0.5 units per level
        max: 20,          // Cap at 20 units
      },

      // Flee speed multiplier (how fast they flee)
      fleeSpeedMultiplier: {
        base: 1.8,        // Level 1: 1.8x speed
        increment: 0.1,   // +0.1 per level
        max: 3.0,         // Cap at 3x
      },

      // Jump force multiplier (player jump height scales slightly)
      jumpMultiplier: {
        base: 1.0,        // Level 1: normal jump
        increment: 0.02,  // +2% per level (very gradual)
        max: 1.5,         // Cap at 1.5x jump force
      },

      // Bomb spawn rate (falling bombs per second)
      bombSpawnRate: {
        base: 0.1,        // Starting spawn rate at startLevel
        startLevel: 3,    // Bombs start at level 3
        increment: 0.1,   // +0.1 bombs/sec per level after startLevel
        max: 1.5,         // Cap at 1.5 bombs/sec
      },

      // Bomb damage (health removed per explosion)
      bombDamage: {
        base: 25,         // Level 3: 25 damage (1/4 of max health)
        increment: 2,     // +2 damage per level
        max: 50,          // Cap at 50 damage (1/2 of max health)
      },

      // Bomb explosion radius (units)
      bombRadius: {
        base: 4,          // Level 3: 4 unit radius
        increment: 0.2,   // +0.2 units per level
        max: 8,           // Cap at 8 unit radius
      },

      // Rarity weights (shift toward rare/epic at higher levels)
      // Uses sigmoid-like curves for smooth transitions
    };

    // ── Subscribe to level up events ──
    this.state.on('levelUp', ({ level }) => this._onLevelUp(level));

    // ── Initialize difficulty for level 1 ──
    this._calculateDifficulty(this.state.level);
  }

  /**
   * Handle level up event.
   * @param {number} level - New level
   */
  _onLevelUp(level) {
    console.log(`[DifficultySystem] Level ${level} reached - recalculating difficulty...`);
    this._calculateDifficulty(level);
  }

  /**
   * Calculate difficulty config for a given level.
   * @param {number} level - Player level
   */
  _calculateDifficulty(level) {
    const config = {
      // ── Spawn parameters ──
      spawnRate: this._scale('spawnRate', level),

      // ── Movement parameters ──
      baseSpeed: 3, // Base speed stays constant
      speedMultiplier: this._scale('speedMultiplier', level),
      fleeDistance: this._scale('fleeDistance', level),
      fleeSpeedMultiplier: this._scale('fleeSpeedMultiplier', level),

      // ── Player physics ──
      jumpMultiplier: this._scale('jumpMultiplier', level),

      // ── Bomb parameters ──
      bombSpawnRate: this._scale('bombSpawnRate', level),
      bombDamage: this._scale('bombDamage', level),
      bombRadius: this._scale('bombRadius', level),

      // ── Rarity weights (dynamic based on level) ──
      rarityWeights: this._calculateRarityWeights(level),

      // ── Behavior weights (could scale too, but keeping static for now) ──
      behaviorWeights: {
        idle: 0.4,
        flee: 0.0, // Flee is proximity-triggered
        zigzag: 0.3,
        flyup: 0.3,
      },

      // ── Metadata ──
      level,
      timestamp: Date.now(),
    };

    // Store in GameState
    this.state.difficultyConfig = config;

    // Update PigeonSystem if available
    if (this.pigeonSystem) {
      this.pigeonSystem.updateConfig(config);
    }

    // Log for verification
    this._logConfig(config);

    // Emit event (for future systems that need to react)
    this.state.emit('difficultyChanged', { config, level });
  }

  /**
   * Scale a parameter using its curve definition.
   * @param {string} curveName - Name of the curve
   * @param {number} level - Player level
   * @returns {number}
   */
  _scale(curveName, level) {
    const curve = this.curves[curveName];
    if (!curve) {
      console.warn(`[DifficultySystem] Unknown curve: ${curveName}`);
      return 1;
    }

    // Check if curve has a start level (e.g., bombSpawnRate)
    if (curve.startLevel && level < curve.startLevel) {
      return 0; // Return 0 if below start level (not active yet)
    }

    // For curves with startLevel: level 3 = base, level 4 = base + increment, etc.
    // For normal curves: level 1 = base, level 2 = base + increment, etc.
    const adjustedLevel = curve.startLevel ? level - curve.startLevel : level - 1;

    // Linear scaling with cap
    const value = curve.base + adjustedLevel * curve.increment;
    return Math.min(value, curve.max);
  }

  /**
   * Calculate rarity weights based on level.
   * Higher levels shift probability toward rare/epic.
   * @param {number} level
   * @returns {{ normal: number, rare: number, epic: number }}
   */
  _calculateRarityWeights(level) {
    // Use sigmoid-like curves for smooth transitions
    // Level 1: mostly normal (70% / 25% / 5%)
    // Level 5: balanced (50% / 35% / 15%)
    // Level 10: more rare/epic (30% / 45% / 25%)

    // Sigmoid function: smooth S-curve
    const sigmoid = (x, midpoint = 5, steepness = 0.5) => {
      return 1 / (1 + Math.exp(-steepness * (x - midpoint)));
    };

    // Calculate shift factor (0 at level 1, 1 at level 10+)
    const shift = Math.min(sigmoid(level, 5, 0.8), 1);

    // Start weights
    const normalStart = 0.70;
    const rareStart = 0.25;
    const epicStart = 0.05;

    // End weights (high level)
    const normalEnd = 0.30;
    const rareEnd = 0.45;
    const epicEnd = 0.25;

    // Interpolate
    const normal = normalStart + (normalEnd - normalStart) * shift;
    const rare = rareStart + (rareEnd - rareStart) * shift;
    const epic = epicStart + (epicEnd - epicStart) * shift;

    // Normalize to ensure sum = 1.0
    const total = normal + rare + epic;

    return {
      normal: normal / total,
      rare: rare / total,
      epic: epic / total,
    };
  }

  /**
   * Log difficulty config for debugging.
   * @param {Object} config
   */
  _logConfig(config) {
    console.log(
      `[DifficultySystem] Level ${config.level} Config:`,
      `\n  📊 Spawn Rate: ${config.spawnRate.toFixed(2)}/sec`,
      `\n  ⚡ Speed: ${config.speedMultiplier.toFixed(2)}x`,
      `\n  🏃 Flee Distance: ${config.fleeDistance.toFixed(1)} units`,
      `\n  💨 Flee Speed: ${config.fleeSpeedMultiplier.toFixed(2)}x`,
      `\n  🎲 Rarities: Normal ${(config.rarityWeights.normal * 100).toFixed(0)}% | Rare ${(config.rarityWeights.rare * 100).toFixed(0)}% | Epic ${(config.rarityWeights.epic * 100).toFixed(0)}%`
    );
  }

  /**
   * Manually recalculate difficulty (for testing).
   */
  recalculate() {
    this._calculateDifficulty(this.state.level);
  }

  /**
   * Get current difficulty config.
   * @returns {Object}
   */
  get config() {
    return this.state.difficultyConfig;
  }
}
