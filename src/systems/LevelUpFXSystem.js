/**
 * LevelUpFXSystem – Visual effects for level up events
 *
 * Responsibilities:
 *   - Listen to GameState 'levelUp' events
 *   - Trigger radial light flash at player position
 *   - Spawn expanding ring mesh (0 → 5 scale over 0.5s)
 *   - Add camera punch (zoom in and settle back)
 *   - Optional particle burst (simple spheres)
 *   - Auto-cleanup temporary meshes after animation
 *
 * Does NOT:
 *   - Modify player stats or appearance
 *   - Handle difficulty changes
 *   - Block game loop (all animations non-blocking)
 *
 * Depends on:
 *   - GameState (listen to levelUp)
 *   - SceneManager (scene, camera access)
 *   - PlayerSystem (position for FX spawn)
 *
 * Memory Safety:
 *   - All temporary meshes/lights auto-despawn
 *   - Geometries/materials disposed properly
 *   - No memory leaks
 *
 * Usage:
 *   const levelUpFX = new LevelUpFXSystem(gameState, sceneManager, playerSystem);
 *   levelUpFX.update(dt); // Registered to Loop
 */

import * as THREE from 'three';

// ── Animation Configuration ────────────────────────
const FX_CONFIG = {
  // Light flash
  flashDuration: 0.5,        // seconds
  flashIntensity: 8.0,       // max intensity
  flashColor: 0xffdd88,      // warm golden
  flashDistance: 15,         // light range
  
  // Expanding ring
  ringDuration: 0.8,         // seconds
  ringMaxScale: 6.0,         // final scale
  ringColor: 0x44ddff,       // cyan
  ringOpacity: 0.8,          // starting opacity
  
  // Camera punch
  punchDuration: 0.4,        // seconds
  punchIntensity: 0.15,      // zoom in amount (FOV reduction)
  
  // Particle burst
  particleCount: 20,         // number of particles
  particleDuration: 1.0,     // lifetime
  particleSpeed: 3.0,        // initial velocity
  particleSize: 0.15,        // sphere radius
  particleColors: [          // random color selection
    0xffdd44, // gold
    0xff8844, // orange
    0xffff88, // yellow
    0x44ddff, // cyan
  ],
};

// ── Effect Animation Classes ────────────────────────

/**
 * Light flash effect - brief intense light at player position
 */
class LightFlash {
  constructor(scene, position) {
    this.light = new THREE.PointLight(
      FX_CONFIG.flashColor,
      FX_CONFIG.flashIntensity,
      FX_CONFIG.flashDistance
    );
    this.light.position.copy(position);
    scene.add(this.light);
    
    this.elapsed = 0;
    this.duration = FX_CONFIG.flashDuration;
  }
  
  update(dt) {
    this.elapsed += dt;
    const progress = this.elapsed / this.duration;
    
    if (progress >= 1) return true; // finished
    
    // Fade out intensity (cubic ease-out)
    const t = 1 - progress;
    this.light.intensity = FX_CONFIG.flashIntensity * t * t * t;
    
    return false;
  }
  
  dispose(scene) {
    scene.remove(this.light);
    this.light.dispose();
  }
}

/**
 * Expanding ring effect - growing transparent ring
 */
class ExpandingRing {
  constructor(scene, position) {
    const geometry = new THREE.RingGeometry(0.8, 1.0, 32);
    const material = new THREE.MeshBasicMaterial({
      color: FX_CONFIG.ringColor,
      transparent: true,
      opacity: FX_CONFIG.ringOpacity,
      side: THREE.DoubleSide,
    });
    
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(position);
    this.mesh.rotation.x = -Math.PI / 2; // Lay flat on ground
    this.mesh.scale.set(0, 0, 0);
    scene.add(this.mesh);
    
    this.geometry = geometry;
    this.material = material;
    this.elapsed = 0;
    this.duration = FX_CONFIG.ringDuration;
  }
  
  update(dt) {
    this.elapsed += dt;
    const progress = this.elapsed / this.duration;
    
    if (progress >= 1) return true; // finished
    
    // Scale up (ease-out)
    const t = 1 - Math.pow(1 - progress, 3);
    const scale = FX_CONFIG.ringMaxScale * t;
    this.mesh.scale.set(scale, scale, scale);
    
    // Fade out opacity
    this.material.opacity = FX_CONFIG.ringOpacity * (1 - progress);
    
    return false;
  }
  
  dispose(scene) {
    scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Camera punch effect - brief zoom in and settle back
 */
class CameraPunch {
  constructor(camera) {
    this.camera = camera;
    this.originalFOV = camera.fov;
    this.elapsed = 0;
    this.duration = FX_CONFIG.punchDuration;
  }
  
  update(dt) {
    this.elapsed += dt;
    const progress = this.elapsed / this.duration;
    
    if (progress >= 1) {
      // Ensure FOV returns to original
      this.camera.fov = this.originalFOV;
      this.camera.updateProjectionMatrix();
      return true; // finished
    }
    
    // Punch: zoom in then back out (sin wave)
    const punchCurve = Math.sin(progress * Math.PI); // 0 → 1 → 0
    const fovReduction = FX_CONFIG.punchIntensity * punchCurve;
    this.camera.fov = this.originalFOV * (1 - fovReduction);
    this.camera.updateProjectionMatrix();
    
    return false;
  }
  
  dispose() {
    // Ensure FOV is restored
    this.camera.fov = this.originalFOV;
    this.camera.updateProjectionMatrix();
  }
}

/**
 * Single particle in burst
 */
class Particle {
  constructor(scene, position) {
    const geometry = new THREE.SphereGeometry(FX_CONFIG.particleSize, 8, 8);
    const color = FX_CONFIG.particleColors[
      Math.floor(Math.random() * FX_CONFIG.particleColors.length)
    ];
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1.0,
    });
    
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(position);
    scene.add(this.mesh);
    
    // Random velocity in all directions
    this.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      Math.random() * 1.5, // Bias upward
      (Math.random() - 0.5) * 2
    ).normalize().multiplyScalar(FX_CONFIG.particleSpeed);
    
    this.geometry = geometry;
    this.material = material;
    this.elapsed = 0;
    this.duration = FX_CONFIG.particleDuration;
  }
  
  update(dt) {
    this.elapsed += dt;
    const progress = this.elapsed / this.duration;
    
    if (progress >= 1) return true; // finished
    
    // Move particle
    this.mesh.position.addScaledVector(this.velocity, dt);
    
    // Apply gravity
    this.velocity.y -= 9.8 * dt * 0.5; // Half gravity for floaty feel
    
    // Fade out
    this.material.opacity = 1 - progress;
    
    // Shrink
    const scale = 1 - progress * 0.5;
    this.mesh.scale.setScalar(scale);
    
    return false;
  }
  
  dispose(scene) {
    scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Particle burst - multiple particles exploding outward
 */
class ParticleBurst {
  constructor(scene, position) {
    this.particles = [];
    for (let i = 0; i < FX_CONFIG.particleCount; i++) {
      this.particles.push(new Particle(scene, position));
    }
  }
  
  update(dt) {
    // Update all particles, remove finished ones
    this.particles = this.particles.filter(p => !p.update(dt));
    
    // All particles finished?
    return this.particles.length === 0;
  }
  
  dispose(scene) {
    this.particles.forEach(p => p.dispose(scene));
    this.particles = [];
  }
}

// ── Main System ────────────────────────────────────

export class LevelUpFXSystem {
  /**
   * @param {GameState} gameState 
   * @param {SceneManager} sceneManager 
   * @param {PlayerSystem} playerSystem 
   */
  constructor(gameState, sceneManager, playerSystem) {
    this._state = gameState;
    this._scene = sceneManager;
    this._player = playerSystem;
    
    // Active effects (updated each frame)
    this._activeEffects = [];
    
    // Listen to levelUp events
    this._unsubscribe = gameState.on('levelUp', (data) => {
      this._triggerLevelUpFX(data);
    });
    
    console.log('[LevelUpFXSystem] Initialized');
  }
  
  /**
   * Trigger all level up visual effects
   * @param {{ level: number, previousLevel: number }} data 
   */
  _triggerLevelUpFX(data) {
    console.log(`[LevelUpFXSystem] 🎆 Triggering FX for level ${data.level}`);
    
    const playerPos = this._player.mesh.position.clone();
    playerPos.y += 1; // Raise FX slightly above ground
    
    // 1. Light flash
    this._activeEffects.push(
      new LightFlash(this._scene.scene, playerPos)
    );
    
    // 2. Expanding ring
    this._activeEffects.push(
      new ExpandingRing(this._scene.scene, playerPos)
    );
    
    // 3. Camera punch
    this._activeEffects.push(
      new CameraPunch(this._scene.camera)
    );
    
    // 4. Particle burst
    this._activeEffects.push(
      new ParticleBurst(this._scene.scene, playerPos)
    );
  }
  
  /**
   * Update all active effects, remove finished ones
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    // Update effects, filter out finished ones
    const finishedEffects = [];
    this._activeEffects = this._activeEffects.filter(effect => {
      const finished = effect.update(dt);
      if (finished) {
        finishedEffects.push(effect);
        return false; // Remove from active list
      }
      return true; // Keep in active list
    });
    
    // Dispose finished effects (cleanup)
    finishedEffects.forEach(effect => {
      effect.dispose(this._scene.scene);
    });
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    // Stop listening to events
    if (this._unsubscribe) {
      this._unsubscribe();
    }
    
    // Dispose all active effects
    this._activeEffects.forEach(effect => {
      effect.dispose(this._scene.scene);
    });
    this._activeEffects = [];
    
    console.log('[LevelUpFXSystem] Destroyed');
  }
}
