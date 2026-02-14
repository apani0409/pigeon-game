/**
 * SpawnSystem – Advanced spawn logic with spatial awareness
 *
 * Responsibilities:
 *   - Calculate smart spawn positions (safe distance, camera-aware)
 *   - Manage spawn rate based on difficulty level
 *   - Enforce spawn caps (max active pigeons)
 *   - Handle rare spawn burst events
 *   - Avoid overcrowding the scene
 *
 * Does NOT:
 *   - Manage pigeon behavior (that's PigeonSystem)
 *   - Handle collision detection
 *   - Manage pigeon lifecycle (despawn logic)
 *
 * Depends on:
 *   - GameState (listen to levelUp for burst events)
 *   - SceneManager (camera access for FOV-aware spawning)
 *   - PlayerSystem (position for spawn radius calculation)
 *   - PigeonSystem (spawn method for creating pigeons)
 *
 * Usage:
 *   const spawner = new SpawnSystem(gameState, sceneManager, playerSystem, pigeonSystem);
 *   spawner.update(dt); // Registered to Loop
 */

import * as THREE from 'three';

// ── Spawn Configuration ────────────────────────────────
const SPAWN_CONFIG = {
  // Safe spawn distance from player
  minSpawnDistance: 6.0,      // Don't spawn too close
  maxSpawnDistance: 14.0,     // Don't spawn too far
  spawnHeight: 2.0,           // Y position for spawns
  
  // Spawn rate
  baseSpawnInterval: 1.0,     // Seconds (1 pigeon per second baseline)
  minSpawnInterval: 0.3,      // Prevent insane spawn speeds (minimum 0.3s)
  
  // Progressive scaling: spawnInterval = baseInterval / (1 + level * 0.15)
  levelScalingFactor: 0.15,
  
  // Spawn cap
  maxActivePigeons: 40,
  
  // Camera avoidance
  cameraAvoidanceAngle: 60,   // Degrees (60° cone in front of camera)
  spawnRetryAttempts: 5,      // Max retries to find valid position
  
  // Rare spawn burst (every N levels)
  burstIntervalLevels: 5,
  burstDuration: 3.0,         // Seconds
  burstRarityMultiplier: 1.5, // Increase rare/epic weights
  
  // Debug
  debugEnabled: false,
};

// ── Helper: Calculate spawn interval based on level ────

/**
 * Calculate spawn interval using progressive curve.
 * Formula: spawnInterval = baseInterval / (1 + level * 0.15)
 * @param {number} level - Current game level (1-based)
 * @returns {number} - Spawn interval in seconds
 */
function calculateSpawnInterval(level) {
  const denominator = 1 + (level - 1) * SPAWN_CONFIG.levelScalingFactor;
  let interval = SPAWN_CONFIG.baseSpawnInterval / denominator;
  
  // Clamp to minimum to prevent insane speeds
  interval = Math.max(interval, SPAWN_CONFIG.minSpawnInterval);
  
  return interval;
}

/**
 * Calculate angle between two 3D vectors (in degrees).
 * @param {THREE.Vector3} v1
 * @param {THREE.Vector3} v2
 * @returns {number} - Angle in degrees
 */
function angleBetween(v1, v2) {
  const cosAngle = v1.dot(v2) / (v1.length() * v2.length());
  // Clamp to [-1, 1] to avoid NaN from floating point errors
  const clamped = Math.max(-1, Math.min(1, cosAngle));
  return Math.acos(clamped) * (180 / Math.PI);
}

// ── Main System ──────────────────────────────────────

export class SpawnSystem {
  /**
   * @param {GameState} gameState 
   * @param {SceneManager} sceneManager 
   * @param {PlayerSystem} playerSystem 
   * @param {PigeonSystem} pigeonSystem 
   */
  constructor(gameState, sceneManager, playerSystem, pigeonSystem) {
    this._state = gameState;
    this._scene = sceneManager;
    this._player = playerSystem;
    this._pigeons = pigeonSystem;
    
    // Spawn accumulator (for time-based spawning)
    this._spawnAccumulator = 0;
    this._currentSpawnInterval = SPAWN_CONFIG.baseSpawnInterval;
    
    // Spawn caps
    this._maxActivePigeons = SPAWN_CONFIG.maxActivePigeons;
    
    // Rare spawn burst
    this._isBurstActive = false;
    this._burstTimer = 0;
    this._burstStartLevel = 0;
    
    // Listen for level up events (trigger burst every 5 levels)
    this._unsubscribe = gameState.on('levelUp', ({ level }) => {
      this._onLevelUp(level);
    });
    
    console.log('[SpawnSystem] Initialized');
    console.log(`[SpawnSystem] Base spawn interval: ${SPAWN_CONFIG.baseSpawnInterval}s`);
    console.log(`[SpawnSystem] Max active pigeons: ${this._maxActivePigeons}`);
    console.log(`[SpawnSystem] Safe spawn range: ${SPAWN_CONFIG.minSpawnDistance}-${SPAWN_CONFIG.maxSpawnDistance} units`);
  }
  
  /**
   * Handle level up events
   */
  _onLevelUp(level) {
    // Trigger burst every N levels
    if (level > 1 && level % SPAWN_CONFIG.burstIntervalLevels === 0) {
      this._triggerRareBurst(level);
    }
    
    // Update spawn interval based on new level
    this._currentSpawnInterval = calculateSpawnInterval(level);
    
    if (SPAWN_CONFIG.debugEnabled) {
      console.log(`[SpawnSystem] Level ${level} → spawn interval: ${this._currentSpawnInterval.toFixed(3)}s`);
    }
  }
  
  /**
   * Trigger a rare spawn burst
   */
  _triggerRareBurst(level) {
    this._isBurstActive = true;
    this._burstTimer = SPAWN_CONFIG.burstDuration;
    this._burstStartLevel = level;
    
    console.log(`[SpawnSystem] 🎆 RARE SPAWN BURST triggered at level ${level}!`);
  }
  
  /**
   * Check if a spawn position is within camera's forward view cone
   * (to be avoided if possible)
   * @param {THREE.Vector3} position - Spawn position candidate
   * @returns {boolean} - True if position is in forbidden zone
   */
  _isInCameraForwardCone(position) {
    const camera = this._scene.camera;
    const cameraPos = camera.position;
    
    // Vector from camera to spawn position
    const toSpawn = new THREE.Vector3()
      .copy(position)
      .sub(cameraPos);
    
    // Camera forward direction
    const cameraForward = new THREE.Vector3(0, 0, -1)
      .applyQuaternion(camera.quaternion);
    
    // Calculate angle between camera forward and spawn position
    const angle = angleBetween(cameraForward, toSpawn);
    
    // If angle is within threshold, it's in the forbidden zone
    return angle < SPAWN_CONFIG.cameraAvoidanceAngle;
  }
  
  /**
   * Calculate a random spawn position around the player
   * - Safe distance (6-14 units from player)
   * - Circular distribution
   * - Camera-aware (try to avoid spawning in front of camera)
   * @returns {THREE.Vector3} - Spawn position
   */
  _calculateSpawnPosition() {
    const playerPos = this._player.position;
    
    // Retry loop to find camera-aware position
    for (let attempt = 0; attempt < SPAWN_CONFIG.spawnRetryAttempts; attempt++) {
      // Random angle around player
      const angle = Math.random() * Math.PI * 2;
      
      // Random distance within safe range
      const distance = SPAWN_CONFIG.minSpawnDistance + 
                      Math.random() * (SPAWN_CONFIG.maxSpawnDistance - SPAWN_CONFIG.minSpawnDistance);
      
      // Calculate candidate position
      const spawnPos = new THREE.Vector3(
        playerPos.x + Math.cos(angle) * distance,
        SPAWN_CONFIG.spawnHeight,  // Fixed Y
        playerPos.z + Math.sin(angle) * distance
      );
      
      // Check if outside camera cone (preferred)
      if (!this._isInCameraForwardCone(spawnPos)) {
        return spawnPos;
      }
    }
    
    // If all retries failed, just return last attempted position
    // (it's still safe distance-wise, just might be in camera view)
    const angle = Math.random() * Math.PI * 2;
    const distance = SPAWN_CONFIG.minSpawnDistance + 
                    Math.random() * (SPAWN_CONFIG.maxSpawnDistance - SPAWN_CONFIG.minSpawnDistance);
    
    return new THREE.Vector3(
      playerPos.x + Math.cos(angle) * distance,
      SPAWN_CONFIG.spawnHeight,
      playerPos.z + Math.sin(angle) * distance
    );
  }
  
  /**
   * Get modified rarity weights during burst
   * @returns {Object} - Rarity weights { normal, rare, epic }
   */
  _getRarityWeights() {
    const baseWeights = this._pigeons.config.rarityWeights || {
      normal: 0.7,
      rare: 0.25,
      epic: 0.05,
    };
    
    if (!this._isBurstActive) {
      return baseWeights;
    }
    
    // During burst: increase rare/epic weights
    const multiplier = SPAWN_CONFIG.burstRarityMultiplier;
    const burstedWeights = {
      normal: baseWeights.normal * 0.7,      // Reduce normal
      rare: baseWeights.rare * multiplier,   // Boost rare
      epic: baseWeights.epic * multiplier,   // Boost epic
    };
    
    // Normalize to sum to 1.0
    const total = burstedWeights.normal + burstedWeights.rare + burstedWeights.epic;
    return {
      normal: burstedWeights.normal / total,
      rare: burstedWeights.rare / total,
      epic: burstedWeights.epic / total,
    };
  }
  
  /**
   * Roll rarity with modified weights during burst
   * @returns {string} - 'normal', 'rare', or 'epic'
   */
  _rollRarity() {
    const weights = this._getRarityWeights();
    const rand = Math.random();
    let cumulative = 0;
    
    for (const [rarity, chance] of Object.entries(weights)) {
      cumulative += chance;
      if (rand < cumulative) {
        return rarity;
      }
    }
    
    return 'normal'; // Fallback
  }
  
  /**
   * Attempt to spawn a pigeon if conditions allow
   */
  _attemptSpawn() {
    // Check spawn cap
    if (this._pigeons.activePigeons.size >= this._maxActivePigeons) {
      if (SPAWN_CONFIG.debugEnabled) {
        console.log(`[SpawnSystem] Spawn cap reached (${this._maxActivePigeons})`);
      }
      return;
    }
    
    // Calculate spawn position
    const spawnPos = this._calculateSpawnPosition();
    
    // Determine rarity
    const rarity = this._rollRarity();
    
    // Spawn via PigeonSystem
    const pigeon = this._pigeons.spawn(spawnPos.x, spawnPos.y, spawnPos.z, rarity);
    
    if (SPAWN_CONFIG.debugEnabled && pigeon) {
      console.log(`[SpawnSystem] Spawned ${rarity} at (${spawnPos.x.toFixed(1)}, ${spawnPos.y}, ${spawnPos.z.toFixed(1)}) | Active: ${this._pigeons.activePigeons.size}`);
    }
  }
  
  /**
   * Update spawn system
   * @param {number} dt - Delta time
   */
  update(dt) {
    // Update burst timer
    if (this._isBurstActive) {
      this._burstTimer -= dt;
      if (this._burstTimer <= 0) {
        this._isBurstActive = false;
        console.log('[SpawnSystem] Rare spawn burst ended');
      }
    }
    
    // Accumulate spawn time
    this._spawnAccumulator += dt;
    
    // Spawn pigeons based on accumulated time
    while (this._spawnAccumulator >= this._currentSpawnInterval) {
      this._attemptSpawn();
      this._spawnAccumulator -= this._currentSpawnInterval;
    }
  }
  
  /**
   * Update spawn cap at runtime
   * @param {number} maxPigeons
   */
  setMaxActivePigeons(max) {
    this._maxActivePigeons = Math.max(1, max);
    console.log(`[SpawnSystem] Max active pigeons updated to ${this._maxActivePigeons}`);
  }
  
  /**
   * Get current spawn interval
   * @returns {number}
   */
  get spawnInterval() {
    return this._currentSpawnInterval;
  }
  
  /**
   * Get burst status
   * @returns {Object} - { isActive, timeRemaining }
   */
  get burstStatus() {
    return {
      isActive: this._isBurstActive,
      timeRemaining: this._isBurstActive ? this._burstTimer : 0,
    };
  }
  
  /**
   * Enable/disable debug logging
   * @param {boolean} enabled
   */
  setDebug(enabled) {
    SPAWN_CONFIG.debugEnabled = enabled;
    console.log(`[SpawnSystem] Debug logging ${enabled ? 'enabled' : 'disabled'}`);
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    if (this._unsubscribe) {
      this._unsubscribe();
    }
    console.log('[SpawnSystem] Destroyed');
  }
}
