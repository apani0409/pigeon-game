/**
 * PlayerPhysicsSystem – Vertical physics for player (jump + gravity)
 *
 * Responsibilities:
 *   - Apply gravity to player every frame
 *   - Handle jump physics
 *   - Ground collision detection (including obstacles)
 *   - Clamp velocities to safe limits
 *   - Scale jump force via difficulty config
 *
 * Does NOT:
 *   - Use external physics engine
 *   - Handle horizontal movement (PlayerSystem owns that)
 *   - Manage camera (PlayerSystem owns that)
 *
 * Depends on:
 *   - PlayerSystem (modify position.y, access mesh)
 *   - GameState (access difficultyConfig for jumpMultiplier)
 *   - InputSystem (listen for jump input)
 *   - ObstacleSystem (optional - get ground height from obstacles)
 *
 * Manual Integration:
 *   Uses basic Euler integration: velocityY += gravity * dt
 *   No complex physics solver required
 *
 * Usage:
 *   const physics = new PlayerPhysicsSystem(playerSystem, gameState, obstacleSystem);
 *   physics.update(dt); // Registered to Loop
 */

import * as THREE from 'three';

// ── Physics Configuration ───────────────────────────────
const PHYSICS_CONFIG = {
  gravity: -25,              // Downward acceleration (units/s²)
  baseJumpForce: 10,         // Initial jump velocity (units/s)
  terminalVelocity: -40,     // Maximum fall speed (units/s)
  groundLevel: 0,            // Y position of ground
};

export class PlayerPhysicsSystem {
  /**
   * @param {PlayerSystem} playerSystem 
   * @param {GameState} gameState 
   * @param {ObstacleSystem} obstacleSystem - Optional, for obstacle collision
   */
  constructor(playerSystem, gameState, obstacleSystem = null) {
    this._player = playerSystem;
    this._state = gameState;
    this._obstacles = obstacleSystem;
    
    // ── Physics state ──
    this.velocityY = 0;        // Current vertical velocity
    this.grounded = true;      // Is player on ground?
    
    // ── Evolution mechanics (set by EvolutionSystem) ──
    this.gravityMultiplier = 1.0;   // Gravity reduction (1.0 = normal)
    this.jumpMultiplier = 1.0;      // Jump force multiplier
    this.flightEnabled = false;     // Full flight mode (Archangel)
    this.glideEnabled = false;      // Glide mode (Seraph)
    this.liftForce = 15;            // Upward force when flying
    this.maxAltitude = 20;          // Max flight height
    
    // ── Jump input state ──
    this._jumpRequested = false;
    this._spaceHeld = false;        // Track if space is held (for flight)
    
    // ── Listen for spacebar (jump/flight) ──
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    
    console.log('[PlayerPhysicsSystem] Initialized');
    console.log(`[PlayerPhysicsSystem] Gravity: ${PHYSICS_CONFIG.gravity}, Jump Force: ${PHYSICS_CONFIG.baseJumpForce}`);
  }
  
  /**
   * Handle keyboard input for jump/flight
   */
  _handleKeyDown(event) {
    if (event.code === 'Space' && !event.repeat) {
      this._jumpRequested = true;
      this._spaceHeld = true;
    }
  }
  
  /**
   * Handle key release
   */
  _handleKeyUp(event) {
    if (event.code === 'Space') {
      this._spaceHeld = false;
    }
  }
  
  /**
   * Attempt to jump (only if grounded)
   */
  _jump() {
    if (!this.grounded) {
      return; // Can't jump in air
    }
    
    // Get jump multiplier from difficulty config (default 1.0)
    const difficultyMultiplier = this._state.difficultyConfig?.jumpMultiplier || 1.0;
    
    // Combine with evolution jump multiplier
    const totalMultiplier = difficultyMultiplier * this.jumpMultiplier;
    
    // Apply jump force
    this.velocityY = PHYSICS_CONFIG.baseJumpForce * totalMultiplier;
    this.grounded = false;
    
    console.log(`[PlayerPhysicsSystem] Jump! velocityY: ${this.velocityY.toFixed(2)} (multiplier: ${totalMultiplier.toFixed(2)}x)`);
  }
  
  /**
   * Update physics simulation
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    // Handle jump input
    if (this._jumpRequested) {
      this._jump();
      this._jumpRequested = false;
    }
    
    // Handle flight mode (Archangel - level 9+)
    if (this.flightEnabled && this._spaceHeld && !this.grounded) {
      // Apply lift force
      this.velocityY += this.liftForce * dt;
      
      // Cap max altitude
      if (this._player.position.y >= this.maxAltitude) {
        this._player.position.y = this.maxAltitude;
        this.velocityY = 0;
      }
    }
    
    // Apply gravity (modified by evolution stage)
    let gravity = PHYSICS_CONFIG.gravity * this.gravityMultiplier;
    
    // Glide mode (Seraph - level 7+) reduces gravity when falling
    if (this.glideEnabled && !this.grounded && this.velocityY < 0) {
      gravity *= 0.3; // Slow descent
    }
    
    this.velocityY += gravity * dt;
    
    // Clamp to terminal velocity (prevent infinite fall speed)
    this.velocityY = Math.max(this.velocityY, PHYSICS_CONFIG.terminalVelocity);
    
    // Update player Y position
    this._player.position.y += this.velocityY * dt;
    
    // Get ground level (from obstacles or default ground)
    const groundLevel = this._obstacles ? this._obstacles.getGroundHeight() : PHYSICS_CONFIG.groundLevel;
    
    // Ground collision check
    if (this._player.position.y <= groundLevel) {
      // Snap to ground
      this._player.position.y = groundLevel;
      this.velocityY = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
    
    // Update player mesh position (sync visual with logical)
    this._player.mesh.position.y = this._player.position.y;
  }
  
  /**
   * Check if player is grounded
   * @returns {boolean}
   */
  get isGrounded() {
    return this.grounded;
  }
  
  /**
   * Get current vertical velocity
   * @returns {number}
   */
  get verticalVelocity() {
    return this.velocityY;
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    // Remove event listeners
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    console.log('[PlayerPhysicsSystem] Destroyed - event listeners removed');
  }
}
