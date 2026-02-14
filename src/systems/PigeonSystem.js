/**
 * PigeonSystem – Manages pigeon entities with object pooling
 *
 * Responsibilities:
 *   - Spawn/despawn pigeons with object pooling
 *   - AI behaviors (idle, flee, zigzag, fly upward)
 *   - Collision detection with player
 *   - Rarity variants (normal, rare, epic)
 *   - Floating animation
 *
 * Does NOT handle:
 *   - Spawn timing (future SpawnSystem)
 *   - Collection VFX (future FXSystem)
 *   - Difficulty progression (future DifficultySystem)
 *
 * Depends on:
 *   - SceneManager (scene)
 *   - PlayerSystem (position for collision/AI)
 *   - GameState (trigger XP/collection events)
 *
 * Usage:
 *   const pigeons = new PigeonSystem(sceneManager, playerSystem, gameState, config);
 *   pigeons.spawn(x, y, z); // Spawn a pigeon
 *   pigeons.update(dt);     // Update all active pigeons
 */

import * as THREE from 'three';

// ── Pigeon Rarity Definitions ──────────────────────────
// Base stats (colors, XP, collision) - spawn chances come from DifficultySystem
const RARITY = {
  normal: { color: 0x808080, xp: 1, collisionRadius: 1.0 },     // Gray, 1 XP
  rare: { color: 0xffd700, xp: 3, collisionRadius: 1.1 },       // Gold, 3 XP
  epic: { color: 0xff00ff, xp: 10, collisionRadius: 1.3 },      // Magenta, 10 XP (easier to collect)
};

// ── Behavior Types ─────────────────────────────────────
const BEHAVIOR = {
  IDLE: 'idle',
  FLEE: 'flee',
  ZIGZAG: 'zigzag',
  FLY_UP: 'flyup',
};

// ──────────────────────────────────────────────────────
// Pigeon Entity
// ──────────────────────────────────────────────────────

class Pigeon {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.active = false;

    // ── Visual ──
    this.mesh = this._createMesh();
    this.mesh.visible = false;

    // ── Physics (logical position, separate from visual) ──
    this.position = new THREE.Vector3();  // Logical physics position
    this.velocity = new THREE.Vector3();

    // ── Behavior ──
    this.behavior = BEHAVIOR.IDLE;
    this.behaviorTimer = 0;
    this.fleeDirection = new THREE.Vector3();
    this.zigzagPhase = 0;

    // ── Rarity ──
    this.rarity = 'normal';
    this.xpValue = 1;

    // ── Animation ──
    this.floatOffset = Math.random() * Math.PI * 2; // Random phase
    this.floatSpeed = 2 + Math.random(); // Vary speed slightly

    // ── Collision ──
    this.collisionRadius = 1.0;

    // ── Lifetime ──
    this.despawnTimer = 0;
    this.maxLifetime = 30; // Auto-despawn after 30s if not collected

    // ── Debug visualization ──
    this.debugSphere = null;
  }

  /**
   * Create pigeon mesh (simple bird shape).
   * @returns {THREE.Group}
   */
  _createMesh() {
    const group = new THREE.Group();

    // Body (sphere)
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x808080 })
    );
    body.castShadow = true;
    group.add(body);

    // Head (smaller sphere)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x808080 })
    );
    head.position.set(0, 0.3, 0.5);
    head.castShadow = true;
    group.add(head);

    // Wings (flattened boxes)
    const wingGeom = new THREE.BoxGeometry(0.8, 0.1, 0.4);
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x606060 });

    const leftWing = new THREE.Mesh(wingGeom, wingMat);
    leftWing.position.set(-0.6, 0.2, 0);
    leftWing.rotation.z = Math.PI / 6;
    leftWing.castShadow = true;
    group.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeom, wingMat);
    rightWing.position.set(0.6, 0.2, 0);
    rightWing.rotation.z = -Math.PI / 6;
    rightWing.castShadow = true;
    group.add(rightWing);

    // Beak (cone)
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0xffa500 })
    );
    beak.position.set(0, 0.3, 0.8);
    beak.rotation.x = Math.PI / 2;
    beak.castShadow = true;
    group.add(beak);

    // Store references for color changes
    group.userData.body = body;
    group.userData.head = head;

    this.scene.add(group);
    return group;
  }

  /**
   * Activate pigeon at position with rarity.
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {string} rarity - 'normal', 'rare', 'epic'
   */
  spawn(x, y, z, rarity = 'normal') {
    this.active = true;
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.behavior = BEHAVIOR.IDLE;
    this.behaviorTimer = 0;
    this.despawnTimer = 0;
    this.zigzagPhase = 0;

    // Set rarity
    this.rarity = rarity;
    const rarityData = RARITY[rarity];
    this.xpValue = rarityData.xp;
    this.collisionRadius = rarityData.collisionRadius;

    // Update colors
    const color = rarityData.color;
    this.mesh.userData.body.material.color.setHex(color);
    this.mesh.userData.head.material.color.setHex(color);

    // Show mesh at logical position
    this.mesh.visible = true;
    this.mesh.position.copy(this.position);
  }

  /**
   * Deactivate pigeon (return to pool).
   */
  despawn() {
    this.active = false;
    this.mesh.visible = false;
  }

  /**
   * Update pigeon AI and animation.
   * @param {number} dt - Delta time
   * @param {THREE.Vector3} playerPos - Player position
   * @param {Object} config - Difficulty config
   */
  update(dt, playerPos, config) {
    if (!this.active) return;

    // Update lifetime
    this.despawnTimer += dt;
    if (this.despawnTimer > this.maxLifetime) {
      this.despawn();
      return;
    }

    // Update behavior (modifies velocity)
    this._updateBehavior(dt, playerPos, config);

    // CRITICAL: Force Y velocity to 0 for all non-flyup behaviors
    // This prevents any vertical drift
    if (this.behavior !== BEHAVIOR.FLY_UP) {
      this.velocity.y = 0;
    }

    // Apply velocity to logical position
    this.position.add(this.velocity.clone().multiplyScalar(dt));

    // Update visual mesh position (logical + floating animation)
    const floatY = Math.sin(this.despawnTimer * this.floatSpeed + this.floatOffset) * 0.3;
    this.mesh.position.set(
      this.position.x,
      this.position.y + floatY,  // Visual only
      this.position.z
    );

    // Rotate to face movement direction (if moving)
    if (this.velocity.length() > 0.1) {
      const angle = Math.atan2(this.velocity.x, this.velocity.z);
      this.mesh.rotation.y = angle;
    }

    // Wing flap animation (faster when moving)
    const flapSpeed = this.velocity.length() > 0.1 ? 10 : 5;
    const flapAngle = Math.sin(this.despawnTimer * flapSpeed) * 0.3;
    this.mesh.children[2].rotation.z = Math.PI / 6 + flapAngle;  // Left wing
    this.mesh.children[3].rotation.z = -Math.PI / 6 - flapAngle; // Right wing

    // Update debug sphere if active
    if (this.debugSphere) {
      this.debugSphere.position.copy(this.position);
    }
  }

  /**
   * Update AI behavior based on config and player position.
   * @param {number} dt
   * @param {THREE.Vector3} playerPos
   * @param {Object} config
   */
  _updateBehavior(dt, playerPos, config) {
    const distToPlayer = this.position.distanceTo(playerPos);

    // Behavior transition logic
    this.behaviorTimer -= dt;

    // Check if should flee
    if (distToPlayer < config.fleeDistance && this.behavior !== BEHAVIOR.FLEE) {
      this._startFlee(playerPos);
    } else if (this.behaviorTimer <= 0) {
      // Pick new random behavior based on config
      this._pickRandomBehavior(config);
    }

    // Execute current behavior
    switch (this.behavior) {
      case BEHAVIOR.IDLE:
        this._behaviorIdle(dt);
        break;
      case BEHAVIOR.FLEE:
        this._behaviorFlee(dt, config);
        break;
      case BEHAVIOR.ZIGZAG:
        this._behaviorZigzag(dt, config);
        break;
      case BEHAVIOR.FLY_UP:
        this._behaviorFlyUp(dt, config);
        break;
    }
  }

  /**
   * Start fleeing from player.
   * @param {THREE.Vector3} playerPos
   */
  _startFlee(playerPos) {
    this.behavior = BEHAVIOR.FLEE;
    this.behaviorTimer = 2 + Math.random() * 2; // Flee for 2-4 seconds

    // Flee direction = away from player (only on XZ plane)
    this.fleeDirection.copy(this.position).sub(playerPos);
    this.fleeDirection.y = 0; // Keep on horizontal plane
    this.fleeDirection.normalize();
  }

  /**
   * Pick random behavior based on config probabilities.
   * @param {Object} config
   */
  _pickRandomBehavior(config) {
    const rand = Math.random();
    let cumulative = 0;

    for (const [behavior, probability] of Object.entries(config.behaviorWeights)) {
      cumulative += probability;
      if (rand < cumulative) {
        this.behavior = behavior;
        this.behaviorTimer = 2 + Math.random() * 3; // 2-5 seconds
        return;
      }
    }

    // Fallback to idle
    this.behavior = BEHAVIOR.IDLE;
    this.behaviorTimer = 2;
  }

  /** Idle behavior — slow drift */
  _behaviorIdle(dt) {
    this.velocity.multiplyScalar(0.95); // Damping
    this.velocity.y = 0; // No vertical drift
  }

  /** Flee behavior — run away from player (horizontal only) */
  _behaviorFlee(dt, config) {
    const fleeSpeed = config.baseSpeed * config.fleeSpeedMultiplier;
    this.velocity.copy(this.fleeDirection).multiplyScalar(fleeSpeed);
    this.velocity.y = 0; // No vertical movement during flee
  }

  /** Zigzag behavior — sine wave movement (horizontal only) */
  _behaviorZigzag(dt, config) {
    this.zigzagPhase += dt * 3;
    const zigzagSpeed = config.baseSpeed * 0.8;
    
    const forward = new THREE.Vector3(
      Math.cos(this.zigzagPhase * 2),
      0, // NEVER modify Y
      Math.sin(this.zigzagPhase * 2)
    );
    
    this.velocity.copy(forward).multiplyScalar(zigzagSpeed);
    this.velocity.y = 0; // Explicit Y = 0
  }

  /** Fly upward behavior — ascend then drift */
  _behaviorFlyUp(dt, config) {
    const upSpeed = config.baseSpeed * 1.5;
    this.velocity.set(0, upSpeed, 0);
    
    // Despawn if too high
    if (this.position.y > 30) {
      this.despawn();
    }
  }

  /**
   * Check collision with player (with magnetic pull for better game feel).
   * @param {THREE.Vector3} playerPos
   * @param {number} playerRadius
   * @param {number} dt - Delta time for magnetic pull
   * @returns {boolean}
   */
  checkCollision(playerPos, playerRadius, dt = 0) {
    if (!this.active) return false;
    
    const dist = this.position.distanceTo(playerPos);
    const combinedRadius = this.collisionRadius + playerRadius;
    
    // Magnetic pull when close (1.2x the collection radius)
    const magnetRange = combinedRadius * 1.2;
    if (dist < magnetRange && dist > combinedRadius) {
      // Apply gentle pull toward player
      const pullDirection = new THREE.Vector3()
        .copy(playerPos)
        .sub(this.position)
        .normalize();
      
      const pullStrength = 5; // Units per second
      this.velocity.add(pullDirection.multiplyScalar(pullStrength * dt));
      this.velocity.y = 0; // Keep horizontal
    }
    
    // Collision check
    return dist < combinedRadius;
  }

  /**
   * Toggle debug collision sphere visualization.
   * @param {boolean} enabled
   */
  setDebugVisualization(enabled) {
    if (enabled && !this.debugSphere) {
      // Create debug sphere
      const geometry = new THREE.SphereGeometry(this.collisionRadius, 16, 16);
      const material = new THREE.MeshBasicMaterial({
        color: this.rarity === 'epic' ? 0xff00ff : this.rarity === 'rare' ? 0xffd700 : 0x00ff00,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
      });
      this.debugSphere = new THREE.Mesh(geometry, material);
      this.debugSphere.position.copy(this.position);
      this.scene.add(this.debugSphere);
    } else if (!enabled && this.debugSphere) {
      // Remove debug sphere
      this.scene.remove(this.debugSphere);
      this.debugSphere.geometry.dispose();
      this.debugSphere.material.dispose();
      this.debugSphere = null;
    }
  }
}

// ──────────────────────────────────────────────────────
// PigeonSystem – Manages pool of pigeons
// ──────────────────────────────────────────────────────

export class PigeonSystem {
  /**
   * @param {import('../core/SceneManager.js').SceneManager} sceneManager
   * @param {import('./PlayerSystem.js').PlayerSystem} playerSystem
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {Object} config - Difficulty configuration
   */
  constructor(sceneManager, playerSystem, gameState, config = {}) {
    this.scene = sceneManager.scene;
    this.player = playerSystem;
    this.state = gameState;

    // ── Config (injected difficulty settings) ──
    this.config = {
      poolSize: 50,
      baseSpeed: 3,
      fleeDistance: 8,
      fleeSpeedMultiplier: 1.5,
      spawnRate: 0.5, // Default: 0.5 pigeons per second
      behaviorWeights: {
        [BEHAVIOR.IDLE]: 0.4,
        [BEHAVIOR.FLEE]: 0.0, // Flee is triggered by proximity, not random
        [BEHAVIOR.ZIGZAG]: 0.3,
        [BEHAVIOR.FLY_UP]: 0.3,
      },
      ...config,
    };

    // ── Object pool ──
    this.pool = [];
    this.activePigeons = new Set();

    // Initialize pool
    for (let i = 0; i < this.config.poolSize; i++) {
      this.pool.push(new Pigeon(this.scene));
    }

    // ── Player collision settings ──
    this.playerCollisionRadius = 1.5;
  }

  /**
   * Spawn a pigeon at the given position.
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {string} rarity - 'normal', 'rare', 'epic' (optional)
   * @returns {Pigeon | null} - The spawned pigeon, or null if pool exhausted
   */
  spawn(x, y, z, rarity = null) {
    // Get inactive pigeon from pool
    const pigeon = this.pool.find((p) => !p.active);
    if (!pigeon) {
      console.warn('[PigeonSystem] Pool exhausted, cannot spawn pigeon');
      return null;
    }

    // Determine rarity (weighted random if not specified)
    if (!rarity) {
      rarity = this._rollRarity();
    }

    pigeon.spawn(x, y, z, rarity);
    this.activePigeons.add(pigeon);

    return pigeon;
  }

  /**
   * Roll random rarity based on difficulty config weights.
   * @returns {string} - 'normal', 'rare', or 'epic'
   */
  _rollRarity() {
    // Use rarity weights from difficulty config (if available)
    const weights = this.config.rarityWeights || {
      normal: 0.7,
      rare: 0.25,
      epic: 0.05,
    };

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
   * Despawn a specific pigeon.
   * @param {Pigeon} pigeon
   */
  despawn(pigeon) {
    pigeon.despawn();
    this.activePigeons.delete(pigeon);
  }

  /**
   * Despawn all active pigeons.
   */
  despawnAll() {
    for (const pigeon of this.activePigeons) {
      pigeon.despawn();
    }
    this.activePigeons.clear();
  }

  /**
   * Main update loop.
   * IMPORTANT: Spawning is now handled by SpawnSystem.
   * This update only handles pigeon AI and collision detection.
   * @param {number} dt - Delta time
   */
  update(dt) {
    const playerPos = this.player.position;

    // ── Update all active pigeons ──
    for (const pigeon of this.activePigeons) {
      pigeon.update(dt, playerPos, this.config);

      // Check collision (pass dt for magnetic pull)
      if (pigeon.checkCollision(playerPos, this.playerCollisionRadius, dt)) {
        this._collect(pigeon);
      }
    }
  }

  /**
   * Handle pigeon collection.
   * @param {Pigeon} pigeon
   */
  _collect(pigeon) {
    // Trigger state events (combo multiplier applied in addXP)
    this.state.addXP(pigeon.xpValue);
    this.state.collectPigeon(1, pigeon.xpValue, pigeon.rarity);

    // Log rare collection
    if (pigeon.rarity !== 'normal') {
      console.log(`[PigeonSystem] Collected ${pigeon.rarity} pigeon! +${pigeon.xpValue} XP`);
    }

    // Despawn
    this.despawn(pigeon);
  }

  /**
   * Update difficulty config at runtime.
   * IMPORTANT: Only updates config properties, does NOT reset internal state.
   * @param {Object} newConfig
   */
  updateConfig(newConfig) {
    // Merge new config without losing internal state
    Object.assign(this.config, newConfig);
    
    // Log config update for debugging
    console.log(
      `[PigeonSystem] Config updated - Spawn rate: ${this.config.spawnRate.toFixed(2)}/sec, Speed: ${this.config.speedMultiplier?.toFixed(2)}x`
    );
    
    // Note: spawnAccumulator, activePigeons, and pool remain unchanged
    // Existing pigeons continue with their current behavior
  }

  /**
   * Toggle debug collision sphere visualization for all pigeons.
   * @param {boolean} enabled
   */
  toggleDebugVisualization(enabled) {
    for (const pigeon of this.pool) {
      pigeon.setDebugVisualization(enabled);
    }
    console.log(`[PigeonSystem] Debug visualization ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get count of active pigeons.
   * @returns {number}
   */
  get activeCount() {
    return this.activePigeons.size;
  }
}
