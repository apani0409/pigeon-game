/**
 * BombSystem – Falling bombs that explode and damage player
 *
 * Responsibilities:
 *   - Spawn bombs at random positions around player
 *   - Apply gravity physics to bombs
 *   - Detect ground collision and trigger explosion
 *   - Apply damage to player within explosion radius
 *   - Visual FX (flash, expanding sphere)
 *   - Cleanup bomb meshes after explosion
 *
 * Does NOT:
 *   - Use external physics engine
 *   - Handle player death (HealthSystem does that)
 *   - Manage difficulty scaling directly
 *
 * Depends on:
 *   - SceneManager (scene, camera for visual FX)
 *   - PlayerSystem (position for distance check)
 *   - HealthSystem (apply damage)
 *   - GameState (access difficultyConfig)
 *
 * Usage:
 *   const bombs = new BombSystem(sceneManager, playerSystem, healthSystem, gameState);
 *   bombs.update(dt); // Registered to Loop
 */

import * as THREE from 'three';

// ── Bomb Configuration ──────────────────────────────────
const BOMB_CONFIG = {
  spawnHeight: 15,           // Y position where bombs spawn
  gravity: -25,              // Downward acceleration (same as player)
  groundLevel: 0,            // Y position of ground
  
  // Visual
  bombRadius: 0.3,           // Bomb mesh size
  bombColor: 0x333333,       // Dark gray
  
  // Explosion visual
  explosionFlashDuration: 0.3,   // seconds
  explosionSphereMaxScale: 8,    // expanding sphere max size
  explosionSphereDuration: 0.5,  // seconds
};

// ── Individual Bomb ─────────────────────────────────────

class Bomb {
  constructor(scene, position) {
    this.scene = scene;
    this.active = true;
    
    // Physics
    this.position = new THREE.Vector3().copy(position);
    this.velocityY = 0;
    
    // Create bomb mesh (simple sphere)
    const geometry = new THREE.SphereGeometry(BOMB_CONFIG.bombRadius, 16, 16);
    const material = new THREE.MeshStandardMaterial({
      color: BOMB_CONFIG.bombColor,
      emissive: 0xff0000,
      emissiveIntensity: 0.5,
    });
    
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(this.position);
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    
    this.geometry = geometry;
    this.material = material;
  }
  
  /**
   * Update bomb physics
   * @param {number} dt - Delta time
   * @returns {boolean} - True if should explode
   */
  update(dt) {
    if (!this.active) return false;
    
    // Apply gravity
    this.velocityY += BOMB_CONFIG.gravity * dt;
    
    // Update position
    this.position.y += this.velocityY * dt;
    this.mesh.position.y = this.position.y;
    
    // Check ground collision
    if (this.position.y <= BOMB_CONFIG.groundLevel) {
      return true; // Trigger explosion
    }
    
    return false;
  }
  
  /**
   * Cleanup bomb mesh
   */
  dispose() {
    this.active = false;
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ── Explosion Visual Effect ────────────────────────────

class ExplosionEffect {
  constructor(scene, position) {
    this.scene = scene;
    this.elapsed = 0;
    this.duration = BOMB_CONFIG.explosionSphereDuration;
    
    // Create expanding sphere
    const geometry = new THREE.SphereGeometry(1, 16, 16);
    const material = new THREE.MeshBasicMaterial({
      color: 0xff6600,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
    
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(position);
    this.mesh.position.y = BOMB_CONFIG.groundLevel;
    this.mesh.scale.set(0, 0, 0);
    scene.add(this.mesh);
    
    this.geometry = geometry;
    this.material = material;
    
    // Flash light
    this.light = new THREE.PointLight(0xff6600, 10, 20);
    this.light.position.copy(this.mesh.position);
    scene.add(this.light);
  }
  
  /**
   * Update explosion animation
   * @param {number} dt
   * @returns {boolean} - True if finished
   */
  update(dt) {
    this.elapsed += dt;
    const progress = this.elapsed / this.duration;
    
    if (progress >= 1) return true; // Finished
    
    // Expand sphere
    const scale = BOMB_CONFIG.explosionSphereMaxScale * progress;
    this.mesh.scale.set(scale, scale, scale);
    
    // Fade out
    this.material.opacity = 0.8 * (1 - progress);
    
    // Fade light
    this.light.intensity = 10 * (1 - progress);
    
    return false;
  }
  
  /**
   * Cleanup explosion effect
   */
  dispose() {
    this.scene.remove(this.mesh);
    this.scene.remove(this.light);
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ── Main System ─────────────────────────────────────────

export class BombSystem {
  /**
   * @param {SceneManager} sceneManager 
   * @param {PlayerSystem} playerSystem 
   * @param {HealthSystem} healthSystem 
   * @param {GameState} gameState 
   */
  constructor(sceneManager, playerSystem, healthSystem, gameState) {
    this._scene = sceneManager;
    this._player = playerSystem;
    this._health = healthSystem;
    this._state = gameState;
    
    // Active bombs and explosions
    this._activeBombs = [];
    this._activeExplosions = [];
    
    // Spawn timer
    this._spawnAccumulator = 0;
    
    console.log('[BombSystem] Initialized');
  }
  
  /**
   * Spawn a bomb at random position around player
   */
  _spawnBomb() {
    // Get config from difficulty system
    const config = this._state.difficultyConfig || {};
    
    // Random position around player (similar to pigeon spawning)
    const angle = Math.random() * Math.PI * 2;
    const distance = 8 + Math.random() * 6; // 8-14 units from player
    
    const spawnPos = new THREE.Vector3(
      this._player.position.x + Math.cos(angle) * distance,
      BOMB_CONFIG.spawnHeight,
      this._player.position.z + Math.sin(angle) * distance
    );
    
    const bomb = new Bomb(this._scene.scene, spawnPos);
    this._activeBombs.push(bomb);
    
    console.log(`[BombSystem] 💣 Bomb spawned at (${spawnPos.x.toFixed(1)}, ${spawnPos.y}, ${spawnPos.z.toFixed(1)})`);
  }
  
  /**
   * Trigger explosion at position
   * @param {THREE.Vector3} position 
   */
  _explode(position) {
    const config = this._state.difficultyConfig || {};
    const explosionRadius = config.bombRadius || 4;
    const damage = config.bombDamage || 25;
    
    // Check if player is in blast radius
    const playerPos = this._player.position;
    const distance = position.distanceTo(playerPos);
    
    if (distance <= explosionRadius) {
      console.log(`[BombSystem] 💥 Player hit by explosion! Distance: ${distance.toFixed(2)}, Damage: ${damage}`);
      this._health.takeDamage(damage);
    }
    
    // Create visual explosion effect
    const explosion = new ExplosionEffect(this._scene.scene, position);
    this._activeExplosions.push(explosion);
    
    // Camera shake (brief)
    this._cameraShake();
  }
  
  /**
   * Simple camera shake effect
   */
  _cameraShake() {
    const camera = this._scene.camera;
    const originalPos = camera.position.clone();
    
    // Random offset
    const shakeAmount = 0.3;
    camera.position.x += (Math.random() - 0.5) * shakeAmount;
    camera.position.y += (Math.random() - 0.5) * shakeAmount;
    camera.position.z += (Math.random() - 0.5) * shakeAmount;
    
    // Restore after brief delay
    setTimeout(() => {
      camera.position.copy(originalPos);
    }, 100);
  }
  
  /**
   * Update bomb system
   * @param {number} dt - Delta time
   */
  update(dt) {
    const config = this._state.difficultyConfig || {};
    const bombSpawnRate = config.bombSpawnRate || 0; // Default 0 (no bombs)
    
    // Spawn bombs based on spawn rate
    if (bombSpawnRate > 0) {
      this._spawnAccumulator += dt;
      const spawnInterval = 1 / bombSpawnRate;
      
      while (this._spawnAccumulator >= spawnInterval) {
        this._spawnBomb();
        this._spawnAccumulator -= spawnInterval;
      }
    }
    
    // Update active bombs
    const bombsToRemove = [];
    for (let i = 0; i < this._activeBombs.length; i++) {
      const bomb = this._activeBombs[i];
      const shouldExplode = bomb.update(dt);
      
      if (shouldExplode) {
        this._explode(bomb.position.clone());
        bomb.dispose();
        bombsToRemove.push(i);
      }
    }
    
    // Remove exploded bombs (reverse order to maintain indices)
    for (let i = bombsToRemove.length - 1; i >= 0; i--) {
      this._activeBombs.splice(bombsToRemove[i], 1);
    }
    
    // Update active explosions
    const explosionsToRemove = [];
    for (let i = 0; i < this._activeExplosions.length; i++) {
      const explosion = this._activeExplosions[i];
      const finished = explosion.update(dt);
      
      if (finished) {
        explosion.dispose();
        explosionsToRemove.push(i);
      }
    }
    
    // Remove finished explosions (reverse order)
    for (let i = explosionsToRemove.length - 1; i >= 0; i--) {
      this._activeExplosions.splice(explosionsToRemove[i], 1);
    }
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    // Dispose all active bombs
    this._activeBombs.forEach(bomb => bomb.dispose());
    this._activeBombs = [];
    
    // Dispose all active explosions
    this._activeExplosions.forEach(explosion => explosion.dispose());
    this._activeExplosions = [];
    
    console.log('[BombSystem] Destroyed - all bombs cleaned up');
  }
}
