/**
 * ComboSystem – Track rapid pigeon collections and multiply XP rewards
 *
 * Responsibilities:
 *   - Listen to GameState 'pigeonCollected' events
 *   - Track time between collections (2 second window)
 *   - Increment combo on rapid collections (cap at 10x)
 *   - Reset combo when timer expires
 *   - Add bonus XP based on combo multiplier
 *   - Display floating combo text near player
 *   - Emit 'comboChanged' event
 *
 * Does NOT:
 *   - Modify base XP calculation (PigeonSystem handles that)
 *   - Handle difficulty scaling
 *   - Manage player stats directly
 *
 * Depends on:
 *   - GameState (listen pigeonCollected, add bonus XP, emit comboChanged)
 *   - SceneManager (scene for floating text)
 *   - PlayerSystem (position for text spawn)
 *
 * Memory Safety:
 *   - Floating text auto-despawns after animation
 *   - Geometries/materials disposed properly
 *   - No memory leaks
 *
 * Usage:
 *   const combo = new ComboSystem(gameState, sceneManager, playerSystem);
 *   combo.update(dt); // Registered to Loop
 */

import * as THREE from 'three';

// ── Configuration ────────────────────────────────────
const COMBO_CONFIG = {
  windowDuration: 2.0,     // Seconds to maintain combo
  maxCombo: 10,            // Maximum combo multiplier
  
  // Floating text animation
  textDuration: 1.5,       // Text lifetime (seconds)
  textRiseSpeed: 2.0,      // Upward velocity
  textFadeDelay: 0.5,      // Start fading after this duration
  
  // Text appearance
  textColors: {
    1: 0xffffff,   // 1x = white
    2: 0xffff88,   // 2x = light yellow
    3: 0xffdd44,   // 3x = yellow
    5: 0xff8844,   // 5x = orange
    8: 0xff4444,   // 8x = red
    10: 0xff00ff,  // 10x = magenta (max)
  },
};

// ── Floating Combo Text ──────────────────────────────

/**
 * 3D sprite text that floats upward and fades
 */
class ComboText {
  constructor(scene, position, combo) {
    this.elapsed = 0;
    this.duration = COMBO_CONFIG.textDuration;
    
    // Create canvas texture for text
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 256;
    canvas.height = 128;
    
    // Choose color based on combo level
    const color = this._getComboColor(combo);
    
    // Draw text
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.font = 'bold 80px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${combo}x COMBO!`, 128, 64);
    
    // Create sprite
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 1.0,
    });
    
    this.sprite = new THREE.Sprite(material);
    this.sprite.position.copy(position);
    this.sprite.position.y += 2; // Above player head
    this.sprite.scale.set(2, 1, 1); // Billboard size
    scene.add(this.sprite);
    
    this.scene = scene;
    this.texture = texture;
    this.material = material;
    this.velocity = new THREE.Vector3(0, COMBO_CONFIG.textRiseSpeed, 0);
  }
  
  /**
   * Get color for combo level
   */
  _getComboColor(combo) {
    const { textColors } = COMBO_CONFIG;
    if (combo >= 10) return textColors[10];
    if (combo >= 8) return textColors[8];
    if (combo >= 5) return textColors[5];
    if (combo >= 3) return textColors[3];
    if (combo >= 2) return textColors[2];
    return textColors[1];
  }
  
  /**
   * Update position and opacity
   */
  update(dt) {
    this.elapsed += dt;
    const progress = this.elapsed / this.duration;
    
    if (progress >= 1) return true; // finished
    
    // Move upward
    this.sprite.position.addScaledVector(this.velocity, dt);
    
    // Fade out after delay
    const fadeStart = COMBO_CONFIG.textFadeDelay / this.duration;
    if (progress > fadeStart) {
      const fadeProgress = (progress - fadeStart) / (1 - fadeStart);
      this.material.opacity = 1 - fadeProgress;
    }
    
    return false;
  }
  
  /**
   * Cleanup
   */
  dispose() {
    this.scene.remove(this.sprite);
    this.texture.dispose();
    this.material.dispose();
  }
}

// ── Main System ──────────────────────────────────────

export class ComboSystem {
  /**
   * @param {GameState} gameState 
   * @param {SceneManager} sceneManager 
   * @param {PlayerSystem} playerSystem 
   */
  constructor(gameState, sceneManager, playerSystem) {
    this._state = gameState;
    this._scene = sceneManager;
    this._player = playerSystem;
    
    // Combo state
    this._combo = 1;           // Current combo multiplier
    this._timeSinceCollection = 0; // Time since last pigeon collected
    this._isActive = false;    // Is combo window active?
    
    // Active floating texts
    this._activeTexts = [];
    
    // Listen to pigeon collections
    this._unsubscribe = gameState.on('pigeonCollected', (data) => {
      this._onPigeonCollected(data);
    });
    
    console.log('[ComboSystem] Initialized');
  }
  
  /**
   * Handle pigeon collection event
   * @param {{ total: number, count: number, baseXP: number, comboMultiplier: number }} data 
   */
  _onPigeonCollected(data) {
    // Check if within combo window
    if (this._isActive && this._timeSinceCollection < COMBO_CONFIG.windowDuration) {
      // Increment combo (cap at max)
      this._combo = Math.min(this._combo + 1, COMBO_CONFIG.maxCombo);
    } else {
      // Start new combo
      this._combo = 1;
      this._isActive = true;
    }
    
    // Reset timer
    this._timeSinceCollection = 0;
    
    // Update GameState combo multiplier for NEXT collection
    // (current collection already used the previous multiplier)
    this._state.comboMultiplier = this._combo;
    
    // Emit combo changed event
    this._state.emit('comboChanged', {
      combo: this._combo,
      isMaxCombo: this._combo === COMBO_CONFIG.maxCombo,
    });
    
    // Spawn floating text (only if combo > 1)
    if (this._combo > 1) {
      const textPos = this._player.mesh.position.clone();
      this._activeTexts.push(new ComboText(this._scene.scene, textPos, this._combo));
      
      console.log(`[ComboSystem] 🔥 ${this._combo}x COMBO!`);
    }
  }
  
  /**
   * Update combo timer and floating texts
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    // Update combo timer
    if (this._isActive) {
      this._timeSinceCollection += dt;
      
      // Check if combo expired
      if (this._timeSinceCollection >= COMBO_CONFIG.windowDuration) {
        this._resetCombo();
      }
    }
    
    // Update floating texts
    const finishedTexts = [];
    this._activeTexts = this._activeTexts.filter(text => {
      const finished = text.update(dt);
      if (finished) {
        finishedTexts.push(text);
        return false;
      }
      return true;
    });
    
    // Dispose finished texts
    finishedTexts.forEach(text => text.dispose());
  }
  
  /**
   * Reset combo to 1x
   */
  _resetCombo() {
    if (this._combo > 1) {
      console.log('[ComboSystem] Combo expired, reset to 1x');
    }
    this._combo = 1;
    this._isActive = false;
    this._timeSinceCollection = 0;
    
    // Reset GameState combo multiplier
    this._state.comboMultiplier = 1;
    
    // Emit combo reset
    this._state.emit('comboChanged', {
      combo: 1,
      isMaxCombo: false,
    });
  }
  
  /**
   * Get current combo multiplier
   * @returns {number}
   */
  get combo() {
    return this._combo;
  }
  
  /**
   * Get time remaining in combo window
   * @returns {number}
   */
  get timeRemaining() {
    if (!this._isActive) return 0;
    return Math.max(0, COMBO_CONFIG.windowDuration - this._timeSinceCollection);
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    // Unsubscribe from events
    if (this._unsubscribe) {
      this._unsubscribe();
    }
    
    // Dispose all active texts
    this._activeTexts.forEach(text => text.dispose());
    this._activeTexts = [];
    
    console.log('[ComboSystem] Destroyed');
  }
}
