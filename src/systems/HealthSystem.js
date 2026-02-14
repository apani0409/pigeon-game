/**
 * HealthSystem – Player health management with damage and invulnerability
 *
 * Responsibilities:
 *   - Track player health (current/max)
 *   - Handle damage with invulnerability frames
 *   - Handle healing (clamped to max)
 *   - Emit health-related events
 *   - Visual feedback via player material flash
 *
 * Does NOT:
 *   - Handle UI display (UISystem listens to events)
 *   - Deal damage to player (other systems call takeDamage)
 *   - Respawn player (future GameManager)
 *
 * Depends on:
 *   - GameState (emit health events)
 *   - PlayerSystem (visual feedback on damage)
 *
 * Usage:
 *   const health = new HealthSystem(gameState, playerSystem);
 *   health.takeDamage(10);
 *   health.update(dt); // Registered to Loop
 */

export class HealthSystem {
  /**
   * @param {GameState} gameState 
   * @param {PlayerSystem} playerSystem 
   */
  constructor(gameState, playerSystem) {
    this._state = gameState;
    this._player = playerSystem;
    
    // ── Health state ──
    this.maxHealth = 100;
    this.currentHealth = 100;
    
    // ── Invulnerability state ──
    this.invulnerable = false;
    this.invulnerabilityDuration = 1.0; // seconds
    this.invulTimer = 0;
    
    console.log('[HealthSystem] Initialized');
    console.log(`[HealthSystem] Max health: ${this.maxHealth}, Invulnerability: ${this.invulnerabilityDuration}s`);
  }
  
  /**
   * Apply damage to player
   * @param {number} amount - Damage amount
   */
  takeDamage(amount) {
    // Ignore damage if invulnerable
    if (this.invulnerable) {
      console.log('[HealthSystem] Damage blocked (invulnerable)');
      return;
    }
    
    // Apply damage
    const oldHealth = this.currentHealth;
    this.currentHealth -= amount;
    this.currentHealth = Math.max(0, this.currentHealth); // Clamp at 0
    
    console.log(`[HealthSystem] Took ${amount} damage: ${oldHealth} → ${this.currentHealth}`);
    
    // Trigger invulnerability frames
    this.invulnerable = true;
    this.invulTimer = this.invulnerabilityDuration;
    
    // Visual feedback (flash player red)
    this._flashDamage();
    
    // Emit event
    this._state.emit('playerDamaged', {
      damage: amount,
      currentHealth: this.currentHealth,
      maxHealth: this.maxHealth,
      percentage: this.currentHealth / this.maxHealth,
    });
    
    // Check for death
    if (this.currentHealth <= 0) {
      this._onDeath();
    }
  }
  
  /**
   * Heal player
   * @param {number} amount - Heal amount
   */
  heal(amount) {
    const oldHealth = this.currentHealth;
    this.currentHealth += amount;
    this.currentHealth = Math.min(this.currentHealth, this.maxHealth); // Clamp at max
    
    console.log(`[HealthSystem] Healed ${amount}: ${oldHealth} → ${this.currentHealth}`);
    
    // Emit event
    this._state.emit('playerHealed', {
      heal: amount,
      currentHealth: this.currentHealth,
      maxHealth: this.maxHealth,
      percentage: this.currentHealth / this.maxHealth,
    });
  }
  
  /**
   * Handle player death
   */
  _onDeath() {
    console.log('[HealthSystem] 💀 Player died!');
    
    this._state.emit('playerDied', {
      finalHealth: this.currentHealth,
    });
  }
  
  /**
   * Flash player material red on damage
   */
  _flashDamage() {
    // Get player body material
    const body = this._player.mesh.userData.body;
    if (!body) {
      console.warn('[HealthSystem] Player body not found for damage flash');
      return;
    }
    
    // Store original color
    const originalColor = body.material.color.getHex();
    
    // Flash red
    body.material.color.setHex(0xff0000);
    
    // Restore after brief delay
    setTimeout(() => {
      body.material.color.setHex(originalColor);
    }, 150);
  }
  
  /**
   * Update invulnerability timer
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    // Update invulnerability timer
    if (this.invulnerable) {
      this.invulTimer -= dt;
      
      if (this.invulTimer <= 0) {
        this.invulnerable = false;
        this.invulTimer = 0;
        console.log('[HealthSystem] Invulnerability ended');
      }
    }
  }
  
  /**
   * Get current health percentage (0-1)
   * @returns {number}
   */
  get healthPercentage() {
    return this.currentHealth / this.maxHealth;
  }
  
  /**
   * Check if player is alive
   * @returns {boolean}
   */
  get isAlive() {
    return this.currentHealth > 0;
  }
  
  /**
   * Get invulnerability status
   * @returns {boolean}
   */
  get isInvulnerable() {
    return this.invulnerable;
  }
  
  /**
   * Reset health to full (for respawn)
   */
  reset() {
    this.currentHealth = this.maxHealth;
    this.invulnerable = false;
    this.invulTimer = 0;
    console.log('[HealthSystem] Health reset to full');
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    // No event listeners to clean up (uses GameState.emit)
    console.log('[HealthSystem] Destroyed');
  }
}
