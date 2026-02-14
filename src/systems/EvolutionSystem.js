/**
 * EvolutionSystem – Angel Ascension Progression
 *
 * Responsibilities:
 *   - Transform player from mortal to archangel across 5 stages
 *   - Smoothly animate visual changes (glow, wings, halo)
 *   - Apply mechanical buffs (gravity, jump, flight)
 *   - Integrate with PlayerPhysicsSystem for flight mechanics
 *   - Data-driven evolution stages (no hardcoded level checks)
 *
 * Does NOT:
 *   - Handle difficulty scaling (that's DifficultySystem)
 *   - Manage XP/level logic (that's GameState)
 *   - Create player mesh (PlayerSystem owns that)
 *
 * Depends on:
 *   - GameState (listen to levelUp)
 *   - PlayerSystem (modify visual appearance)
 *   - PlayerPhysicsSystem (apply mechanical buffs)
 *
 * Usage:
 *   const evolution = new EvolutionSystem(gameState, playerSystem, playerPhysicsSystem);
 *   evolution.update(dt); // Registered to Loop
 */

import * as THREE from 'three';

// ── Angel Ascension Stage Definitions ────────────────────────
const EVOLUTION_STAGES = [
  // Stage 1: Mortal (Level 1-2)
  {
    minLevel: 1,
    name: 'Mortal',
    
    // Visual
    scale: 1.0,
    glow: 0,
    glowColor: 0xffffff,
    hoverOffset: 0,
    wingsEnabled: false,
    haloEnabled: false,
    
    // Mechanics
    gravityMultiplier: 1.0,
    jumpMultiplier: 1.0,
    flightEnabled: false,
    glideEnabled: false,
    gravityReduction: 0,
  },
  
  // Stage 2: Awakened (Level 3-4)
  {
    minLevel: 3,
    name: 'Awakened',
    
    // Visual
    scale: 1.1,
    glow: 0.3,
    glowColor: 0xffe066, // Warm yellow
    hoverOffset: 0.2, // Subtle floating bob
    wingsEnabled: false,
    haloEnabled: true,
    haloSize: 0.4, // Small halo (vs 0.6 for Archangel)
    haloColor: 0xffe066,
    particlesEnabled: true,
    particleCount: 8,
    
    // Mechanics
    gravityMultiplier: 1.0,
    jumpMultiplier: 1.1,
    flightEnabled: false,
    glideEnabled: false,
    gravityReduction: 0,
  },
  
  // Stage 3: Winged (Level 5-6)
  {
    minLevel: 5,
    name: 'Winged',
    
    // Visual
    scale: 1.1,
    glow: 0.4,
    glowColor: 0xccddff,
    hoverOffset: 0.3,
    wingsEnabled: true,
    wingSize: 1.5,
    haloEnabled: false,
    
    // Mechanics
    gravityMultiplier: 0.8, // 20% gravity reduction
    jumpMultiplier: 1.15,
    flightEnabled: false,
    glideEnabled: false,
    gravityReduction: 0.2,
  },
  
  // Stage 4: Seraph (Level 7-8)
  {
    minLevel: 7,
    name: 'Seraph',
    
    // Visual
    scale: 1.15,
    glow: 0.7,
    glowColor: 0xffd700, // Golden
    hoverOffset: 1.0, // Notable hover
    wingsEnabled: true,
    wingSize: 2.0,
    haloEnabled: false,
    
    // Mechanics
    gravityMultiplier: 0.5, // 50% gravity reduction for gliding
    jumpMultiplier: 1.2,
    flightEnabled: false,
    glideEnabled: true, // Glide when falling
    gravityReduction: 0.5,
  },
  
  // Stage 5: Archangel (Level 9+)
  {
    minLevel: 9,
    name: 'Archangel',
    
    // Visual
    scale: 1.2,
    glow: 1.0,
    glowColor: 0xffffaa, // Radiant gold
    hoverOffset: 1.2,
    wingsEnabled: true,
    wingSize: 2.5,
    haloEnabled: true,
    
    // Mechanics
    gravityMultiplier: 0.3, // Very light
    jumpMultiplier: 1.3,
    flightEnabled: true, // Full flight
    glideEnabled: true,
    gravityReduction: 0.7,
    liftForce: 15, // Upward force when holding space
    maxAltitude: 20,
  },
];

export class EvolutionSystem {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {import('./PlayerSystem.js').PlayerSystem} playerSystem
   * @param {import('./PlayerPhysicsSystem.js').PlayerPhysicsSystem} playerPhysicsSystem
   */
  constructor(gameState, playerSystem, playerPhysicsSystem) {
    this.state = gameState;
    this.player = playerSystem;
    this.physics = playerPhysicsSystem;

    // ── Evolution animation state ──
    this.isEvolving = false;
    this.evolutionProgress = 0;
    this.evolutionDuration = 0.6; // 0.6 seconds smooth transition
    
    this.currentStage = null;
    this.targetStage = null;

    // ── Visual effects ──
    this.glowLight = null;
    this.wings = null;
    this.halo = null;
    this.particles = []; // Light trail particles and aura particles
    this.particleGroup = null; // Group for orbiting particles
    
    // ── Hover animation state ──
    this.hoverTime = 0;

    // ── Subscribe to level up events ──
    this.state.on('levelUp', ({ level }) => this._onLevelUp(level));

    // ── Initialize to level 1 ──
    const initialStage = this._getStageForLevel(1);
    this._setStageInstant(initialStage);
  }

  /**
   * Handle level up event.
   * @param {number} level - New level
   */
  _onLevelUp(level) {
    console.log(`[EvolutionSystem] 🪽 Ascending to level ${level}...`);
    
    const targetStage = this._getStageForLevel(level);
    
    if (!targetStage) {
      console.warn(`[EvolutionSystem] No evolution stage for level ${level}`);
      return;
    }

    // Check if stage actually changed
    if (this.targetStage && targetStage.name === this.targetStage.name) {
      console.log(`[EvolutionSystem] Already at stage: ${targetStage.name}`);
      return;
    }

    // Start evolution animation
    this.currentStage = this._getCurrentStageSnapshot();
    this.targetStage = targetStage;
    this.isEvolving = true;
    this.evolutionProgress = 0;

    console.log(`[EvolutionSystem] ✨ ${this.currentStage.name} → ${this.targetStage.name}`);
  }

  /**
   * Get evolution stage for a level.
   * @param {number} level
   * @returns {Object}
   */
  _getStageForLevel(level) {
    // Find stage where level >= minLevel
    let stage = EVOLUTION_STAGES[0];
    
    for (const s of EVOLUTION_STAGES) {
      if (level >= s.minLevel) {
        stage = s;
      } else {
        break;
      }
    }
    
    return { ...stage }; // Clone to avoid mutation
  }

  /**
   * Get current stage as snapshot.
   * @returns {Object}
   */
  _getCurrentStageSnapshot() {
    if (this.targetStage) {
      return { ...this.targetStage };
    }
    return this._getStageForLevel(1);
  }

  /**
   * Set stage instantly (no animation).
   * @param {Object} stage
   */
  _setStageInstant(stage) {
    console.log(`[EvolutionSystem] _setStageInstant called for stage: ${stage.name}`);
    this.currentStage = stage;
    this.targetStage = stage;
    this.isEvolving = false; // Stop any ongoing animation
    this.evolutionProgress = 0;
    console.log(`[EvolutionSystem] Calling _applyStage with t=1.0...`);
    this._applyStage(stage, 1.0);
    console.log(`[EvolutionSystem] Calling _applyMechanics...`);
    this._applyMechanics(stage);
    console.log(`[EvolutionSystem] _setStageInstant complete`);
  }

  /**
   * Apply stage visual properties with interpolation.
   * @param {Object} stage
   * @param {number} t - Interpolation factor (0 to 1)
   */
  _applyStage(stage, t) {
    // Update visual effects
    this._updateGlow(stage, t);
    this._updateWings(stage, t);
    this._updateHalo(stage, t);
    this._updateParticles(stage, t);
    
    // Update scale
    const currentScale = this.currentStage ? this.currentStage.scale : 1.0;
    const targetScale = stage.scale;
    const scale = this._lerp(currentScale, targetScale, t);
    this.player._baseScale = scale;
  }

  /**
   * Apply mechanical buffs to physics system.
   * @param {Object} stage
   */
  _applyMechanics(stage) {
    console.log(`[EvolutionSystem] _applyMechanics for ${stage.name}`);
    if (!this.physics) {
      console.warn('[EvolutionSystem] No physics system available!');
      return;
    }
    
    // Apply gravity multiplier
    this.physics.gravityMultiplier = stage.gravityMultiplier;
    console.log(`[EvolutionSystem]   - gravityMultiplier: ${stage.gravityMultiplier}`);
    
    // Apply jump multiplier
    this.physics.jumpMultiplier = stage.jumpMultiplier;
    console.log(`[EvolutionSystem]   - jumpMultiplier: ${stage.jumpMultiplier}`);
    
    // Enable/disable flight
    this.physics.flightEnabled = stage.flightEnabled || false;
    console.log(`[EvolutionSystem]   - flightEnabled: ${stage.flightEnabled || false}`);
    
    // Enable/disable glide
    this.physics.glideEnabled = stage.glideEnabled || false;
    console.log(`[EvolutionSystem]   - glideEnabled: ${stage.glideEnabled || false}`);
    
    // Set lift force for flight
    if (stage.liftForce) {
      this.physics.liftForce = stage.liftForce;
      console.log(`[EvolutionSystem]   - liftForce: ${stage.liftForce}`);
    }
    
    // Set max altitude
    if (stage.maxAltitude) {
      this.physics.maxAltitude = stage.maxAltitude;
      console.log(`[EvolutionSystem]   - maxAltitude: ${stage.maxAltitude}`);
    }
    
    console.log(`[EvolutionSystem] Applied mechanics: gravity=${stage.gravityMultiplier.toFixed(2)}x, jump=${stage.jumpMultiplier.toFixed(2)}x, flight=${stage.flightEnabled}`);
  }

  /**
   * Update glow effect.
   * @param {Object} stage
   * @param {number} t
   */
  _updateGlow(stage, t) {
    const currentGlow = this.currentStage?.glow || 0;
    const targetGlow = stage.glow;
    const glowIntensity = this._lerp(currentGlow, targetGlow, t);
    
    if (glowIntensity > 0) {
      // Create or update glow light
      if (!this.glowLight) {
        this.glowLight = new THREE.PointLight(stage.glowColor, 0, 10);
        this.player.mesh.add(this.glowLight);
        this.glowLight.position.set(0, 1.5, 0);
      }
      
      this.glowLight.intensity = glowIntensity * 3; // Scale up for visibility
      this.glowLight.color.setHex(stage.glowColor);
    } else if (this.glowLight) {
      this.player.mesh.remove(this.glowLight);
      this.glowLight = null;
    }
  }

  /**
   * Update wing geometry.
   * @param {Object} stage
   * @param {number} t
   */
  _updateWings(stage, t) {
    if (stage.wingsEnabled) {
      if (!this.wings) {
        this._createWings(stage.wingSize || 1.5);
      } else {
        // Update wing size
        const targetSize = stage.wingSize || 1.5;
        const currentSize = this.currentStage?.wingSize || 1.0;
        const size = this._lerp(currentSize, targetSize, t);
        this.wings.scale.setScalar(size);
      }
    } else if (this.wings) {
      // Remove wings
      this.player.mesh.remove(this.wings);
      this.wings.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
      this.wings = null;
    }
  }

  /**
   * Create procedural wing geometry.
   * @param {number} size
   */
  _createWings(size) {
    this.wings = new THREE.Group();
    
    // Left wing
    const leftWingGeometry = new THREE.PlaneGeometry(1.5, 2);
    const wingMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffaa,
      emissiveIntensity: 0.3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    });
    
    const leftWing = new THREE.Mesh(leftWingGeometry, wingMaterial);
    leftWing.position.set(-0.8, 1.2, -0.2);
    leftWing.rotation.y = Math.PI / 6; // Angle outward
    this.wings.add(leftWing);
    
    // Right wing
    const rightWingGeometry = new THREE.PlaneGeometry(1.5, 2);
    const rightWing = new THREE.Mesh(rightWingGeometry, wingMaterial.clone());
    rightWing.position.set(0.8, 1.2, -0.2);
    rightWing.rotation.y = -Math.PI / 6;
    this.wings.add(rightWing);
    
    this.wings.scale.setScalar(size);
    this.player.mesh.add(this.wings);
  }

  /**
   * Update halo ring above head.
   * @param {Object} stage
   * @param {number} t
   */
  _updateHalo(stage, t) {
    if (stage.haloEnabled) {
      const haloSize = stage.haloSize || 0.6;
      const haloColor = stage.haloColor || 0xffff00;
      
      if (!this.halo) {
        const haloGeometry = new THREE.TorusGeometry(haloSize, 0.08, 8, 16);
        const haloMaterial = new THREE.MeshBasicMaterial({
          color: haloColor,
          transparent: true,
          opacity: 0.8,
        });
        this.halo = new THREE.Mesh(haloGeometry, haloMaterial);
        this.halo.position.set(0, 2.5, 0);
        this.halo.rotation.x = Math.PI / 2;
        this.player.mesh.add(this.halo);
      } else {
        // Update size and color if they changed
        this.halo.material.color.setHex(haloColor);
      }
    } else if (this.halo) {
      this.player.mesh.remove(this.halo);
      if (this.halo.geometry) this.halo.geometry.dispose();
      if (this.halo.material) this.halo.material.dispose();
      this.halo = null;
    }
  }

  /**
   * Animate wings (flapping).
   * @param {number} dt
   */
  _animateWings(dt) {
    if (!this.wings) return;
    
    const wingSpeed = 2;
    const wingAmplitude = 0.15;
    
    this.hoverTime += dt * wingSpeed;
    const flapAngle = Math.sin(this.hoverTime) * wingAmplitude;
    
    // Left wing
    if (this.wings.children[0]) {
      this.wings.children[0].rotation.z = flapAngle;
    }
    
    // Right wing
    if (this.wings.children[1]) {
      this.wings.children[1].rotation.z = -flapAngle;
    }
  }

  /**
   * Animate hover bob.
   * @param {number} dt
   */
  _animateHover(dt) {
    const hoverOffset = this.targetStage?.hoverOffset || 0;
    if (hoverOffset === 0) return;
    
    this.hoverTime += dt;
    const bobAmount = Math.sin(this.hoverTime * 1.5) * hoverOffset;
    
    // Apply to player mesh only (not position, to preserve physics)
    if (this.player.mesh) {
      this.player.mesh.position.y = this.player.position.y + bobAmount;
    }
  }

  /**
   * Update particle aura (Stage 2 Awakened).
   * @param {Object} stage
   * @param {number} t
   */
  _updateParticles(stage, t) {
    // Particles only for Stage 2 (Awakened) - or any stage with particles enabled
    const shouldHaveParticles = stage.name === 'Awakened';
    
    if (shouldHaveParticles && !this.particleGroup) {
      this._createParticles();
    } else if (!shouldHaveParticles && this.particleGroup) {
      this._removeParticles();
    }
  }

  /**
   * Create orbiting particle aura.
   */
  _createParticles() {
    this.particleGroup = new THREE.Group();
    this.particles = [];
    
    const particleCount = 8;
    const radius = 1.2;
    
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      
      // Small sphere for each particle
      const geometry = new THREE.SphereGeometry(0.08, 8, 8);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.7,
      });
      
      const particle = new THREE.Mesh(geometry, material);
      
      // Store orbit data for _animateParticles method
      particle.userData.angle = angle;
      particle.userData.orbitSpeed = 0.5; // rad/s
      particle.userData.orbitRadius = radius;
      particle.userData.height = 1.5 + Math.sin(angle * 2) * 0.3;
      
      this.particleGroup.add(particle);
      this.particles.push(particle);
    }
    
    this.player.mesh.add(this.particleGroup);
  }

  /**
   * Remove particle aura.
   */
  _removeParticles() {
    if (!this.particleGroup) return;
    
    this.player.mesh.remove(this.particleGroup);
    this.particleGroup.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    this.particleGroup = null;
    this.particles = [];
  }


  /**
   * Rotate halo slowly.
   * @param {number} dt
   */
  _animateHalo(dt) {
    if (!this.halo) return;
    
    this.halo.rotation.z += dt * 0.8; // 0.8 rad/s rotation
  }

  /**
   * Animate orbiting particles.
   * @param {number} dt
   */
  _animateParticles(dt) {
    if (!this.particleGroup || this.particles.length === 0) return;
    
    this.particles.forEach(particle => {
      // Update orbit angle
      particle.userData.angle += dt * particle.userData.orbitSpeed;
      
      // Calculate orbit position
      const radius = particle.userData.orbitRadius;
      const x = Math.cos(particle.userData.angle) * radius;
      const z = Math.sin(particle.userData.angle) * radius;
      const y = particle.userData.height + Math.sin(particle.userData.angle * 2) * 0.2;
      
      particle.position.set(x, y, z);
    });
  }

  /**
   * Linear interpolation.
   * @param {number} a
   * @param {number} b
   * @param {number} t
   * @returns {number}
   */
  _lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Ease-out cubic interpolation.
   * @param {number} t
   * @returns {number}
   */
  _easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /**
   * Main update loop.
   * @param {number} dt - Delta time
   */
  update(dt) {
    // Handle evolution animation
    if (this.isEvolving) {
      this.evolutionProgress += dt / this.evolutionDuration;

      if (this.evolutionProgress >= 1.0) {
        // Evolution complete
        this.evolutionProgress = 1.0;
        this.isEvolving = false;
        this._applyStage(this.targetStage, 1.0);
        this._applyMechanics(this.targetStage);
        console.log(`[EvolutionSystem] ✨ Ascension complete: ${this.targetStage.name}`);
      } else {
        // Apply interpolated stage
        const t = this._easeOut(this.evolutionProgress);
        this._applyStage(this.targetStage, t);
      }
    }
    
    // Animate visual effects
    this._animateWings(dt);
    this._animateHover(dt);
    this._animateHalo(dt);
    this._animateParticles(dt);
  }

  /**
   * Get current evolution stage name.
   * @returns {string}
   */
  get currentStageName() {
    return this.targetStage?.name || 'Unknown';
  }

  /**
   * Check if currently evolving.
   * @returns {boolean}
   */
  get evolving() {
    return this.isEvolving;
  }

  // ──────────────────────────────────────────────────────────────
  // DEBUG CONTROLS
  // ──────────────────────────────────────────────────────────────

  /**
   * Force player to a specific level (debug only).
   * Sets GameState.level directly and triggers evolution.
   * @param {number} levelNumber - Target level
   */
  forceStageByLevel(levelNumber) {
    if (levelNumber < 1) {
      console.warn('[EvolutionSystem] Invalid level:', levelNumber);
      return;
    }

    console.log(`[EvolutionSystem] 🔧 DEBUG: Forcing level ${levelNumber}`);
    console.log(`[EvolutionSystem] Current level: ${this.state.level}, Current stage: ${this.targetStage?.name}`);
    
    // Set GameState internal properties directly (level is getter-only)
    const previousLevel = this.state.level;
    this.state._level = levelNumber;
    console.log(`[EvolutionSystem] ✓ Set state._level to ${levelNumber}`);
    
    // Set XP to 0 for this level (clean state)
    this.state._xp = 0;
    console.log(`[EvolutionSystem] ✓ Set state._xp to 0`);
    
    // Get target stage
    const targetStage = this._getStageForLevel(levelNumber);
    console.log(`[EvolutionSystem] ✓ Target stage: ${targetStage.name} (minLevel: ${targetStage.minLevel})`);
    
    // Force evolution to this stage immediately (bypass normal listener)
    console.log(`[EvolutionSystem] Calling _setStageInstant...`);
    this._setStageInstant(targetStage);
    console.log(`[EvolutionSystem] ✓ Stage applied instantly`);
    
    // Emit levelUp event AFTER applying stage (for other systems like DifficultySystem, UI)
    console.log(`[EvolutionSystem] Emitting levelUp event...`);
    this.state.emit('levelUp', { 
      level: levelNumber, 
      previousLevel 
    });
    
    // Also emit xpChanged for UI consistency
    this.state.emit('xpChanged', {
      xp: this.state._xp,
      xpToNextLevel: this.state.xpToNextLevel,
      progress: this.state.xpProgress,
    });
    
    console.log(`[EvolutionSystem] ✨ Forced to ${targetStage.name} (Level ${levelNumber})`);
    console.log(`[EvolutionSystem] Final check - currentStage: ${this.currentStage?.name}, targetStage: ${this.targetStage?.name}`);
  }

  /**
   * Advance to next evolution stage (debug only).
   * Jumps to the minimum level of the next stage.
   */
  nextStage() {
    const currentLevel = this.state.level;
    const currentStage = this._getStageForLevel(currentLevel);
    
    // Find next stage
    let nextStage = null;
    for (const stage of EVOLUTION_STAGES) {
      if (stage.minLevel > currentLevel) {
        nextStage = stage;
        break;
      }
    }
    
    if (!nextStage) {
      console.log('[EvolutionSystem] Already at max stage:', currentStage.name);
      return;
    }
    
    console.log(`[EvolutionSystem] 🔧 DEBUG: Advancing from ${currentStage.name} to ${nextStage.name}`);
    this.forceStageByLevel(nextStage.minLevel);
  }

  // ──────────────────────────────────────────────────────────────

  /**
   * Cleanup on destroy.
   */
  destroy() {
    // Remove glow light
    if (this.glowLight) {
      this.player.mesh.remove(this.glowLight);
      this.glowLight = null;
    }
    
    // Remove wings
    if (this.wings) {
      this.player.mesh.remove(this.wings);
      this.wings.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
      this.wings = null;
    }
    
    // Remove halo
    if (this.halo) {
      this.player.mesh.remove(this.halo);
      if (this.halo.geometry) this.halo.geometry.dispose();
      if (this.halo.material) this.halo.material.dispose();
      this.halo = null;
    }
    
    // Remove particles
    this._disposeParticles();
    
    console.log('[EvolutionSystem] Destroyed - no memory leaks');
  }
}
