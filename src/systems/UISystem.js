/**
 * UISystem – DOM-based UI overlay with advanced HUD features
 *
 * Responsibilities:
 *   - Display XP progress bar with smooth animations
 *   - Display current level with pop animation
 *   - Display pigeon count
 *   - Display combo meter with glow at max combo
 *   - Rare collection visual feedback (color flashes)
 *   - Level progress indicator with pulse near level-up
 *   - React to GameState events (event-driven)
 *   - Smooth CSS-only animations
 *
 * Does NOT:
 *   - Use external UI libraries
 *   - Render to canvas/WebGL
 *   - Handle game logic
 *   - Use setInterval (CSS transitions only)
 *
 * Depends on:
 *   - GameState (event subscriptions: xpChanged, levelUp, pigeonCollected, comboChanged)
 *
 * Usage:
 *   const ui = new UISystem(gameState);
 *   ui.update(dt);  // Optional, for future animations
 */

export class UISystem {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   */
  constructor(gameState) {
    this.state = gameState;

    // ── Inject CSS animations ──
    this._injectCSS();

    // ── Create DOM elements ──
    this._createUI();

    // ── Subscribe to state events ──
    this._subscribeToEvents();

    // ── Initial update ──
    this._updateLevel();
    this._updateNextLevelLabel();
    this._updateXP();
    this._updatePigeons();
    this._updateHealth(100, 100); // Initialize to full health
  }

  /**
   * Inject CSS animations into document.
   */
  _injectCSS() {
    // Check if already injected
    if (document.getElementById('ui-system-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'ui-system-styles';
    style.textContent = `
      @keyframes pulse {
        0%, 100% {
          transform: scale(1);
        }
        50% {
          transform: scale(1.05);
        }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Create DOM overlay with styles.
   */
  _createUI() {
    // Container
    this.container = document.createElement('div');
    this.container.id = 'game-ui';
    Object.assign(this.container.style, {
      position: 'fixed',
      top: '20px',
      left: '20px',
      fontFamily: 'Arial, sans-serif',
      color: '#fff',
      textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
      userSelect: 'none',
      pointerEvents: 'none',
      zIndex: '1000',
      backgroundColor: 'rgba(0, 0, 0, 0.3)',
      padding: '20px',
      borderRadius: '15px',
      backdropFilter: 'blur(5px)',
    });

    // Level display
    this.levelText = document.createElement('div');
    this.levelText.id = 'level-text';
    Object.assign(this.levelText.style, {
      fontSize: '32px',
      fontWeight: 'bold',
      marginBottom: '10px',
      transition: 'all 0.3s ease-out',
    });
    this.container.appendChild(this.levelText);

    // "Next Level" label
    this.nextLevelLabel = document.createElement('div');
    this.nextLevelLabel.id = 'next-level-label';
    Object.assign(this.nextLevelLabel.style, {
      fontSize: '12px',
      fontWeight: 'normal',
      marginBottom: '5px',
      opacity: '0.8',
      transition: 'color 0.3s ease-out',
    });
    this.container.appendChild(this.nextLevelLabel);

    // XP bar container
    const xpBarContainer = document.createElement('div');
    xpBarContainer.id = 'xp-bar-container';
    Object.assign(xpBarContainer.style, {
      width: '300px',
      height: '30px',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      border: '2px solid #fff',
      borderRadius: '15px',
      overflow: 'hidden',
      position: 'relative',
      marginBottom: '10px',
      transition: 'box-shadow 0.3s ease-out',
    });

    // XP bar fill
    this.xpBarFill = document.createElement('div');
    this.xpBarFill.id = 'xp-bar-fill';
    Object.assign(this.xpBarFill.style, {
      width: '0%',
      height: '100%',
      backgroundColor: '#4CAF50',
      transition: 'width 0.3s ease-out, background-color 0.3s ease-out',
      borderRadius: '15px',
    });
    xpBarContainer.appendChild(this.xpBarFill);

    // XP text (overlay on bar)
    this.xpText = document.createElement('div');
    this.xpText.id = 'xp-text';
    Object.assign(this.xpText.style, {
      position: 'absolute',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#fff',
      textShadow: '1px 1px 2px rgba(0,0,0,0.9)',
      transition: 'color 0.3s ease-out',
    });
    xpBarContainer.appendChild(this.xpText);

    this.container.appendChild(xpBarContainer);
    this.xpBarContainer = xpBarContainer; // Store reference

    // Health bar container
    const healthBarContainer = document.createElement('div');
    healthBarContainer.id = 'health-bar-container';
    Object.assign(healthBarContainer.style, {
      width: '300px',
      height: '30px',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      border: '2px solid #fff',
      borderRadius: '15px',
      overflow: 'hidden',
      position: 'relative',
      marginBottom: '10px',
      transition: 'box-shadow 0.3s ease-out',
    });

    // Health bar fill
    this.healthBarFill = document.createElement('div');
    this.healthBarFill.id = 'health-bar-fill';
    Object.assign(this.healthBarFill.style, {
      width: '100%',
      height: '100%',
      backgroundColor: '#4CAF50',
      transition: 'width 0.3s ease-out, background-color 0.3s ease-out',
      borderRadius: '15px',
    });
    healthBarContainer.appendChild(this.healthBarFill);

    // Health text (overlay on bar)
    this.healthText = document.createElement('div');
    this.healthText.id = 'health-text';
    Object.assign(this.healthText.style, {
      position: 'absolute',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#fff',
      textShadow: '1px 1px 2px rgba(0,0,0,0.9)',
    });
    healthBarContainer.appendChild(this.healthText);

    this.container.appendChild(healthBarContainer);
    this.healthBarContainer = healthBarContainer; // Store reference

    // Damage overlay (full screen red flash on damage)
    this.damageOverlay = document.createElement('div');
    this.damageOverlay.id = 'damage-overlay';
    Object.assign(this.damageOverlay.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: '100vw',
      height: '100vh',
      backgroundColor: 'rgba(255, 0, 0, 0)',
      pointerEvents: 'none',
      zIndex: '999',
      transition: 'background-color 0.2s ease-out',
    });
    document.body.appendChild(this.damageOverlay); // Add to body, not container

    // Combo meter
    this.comboMeter = document.createElement('div');
    this.comboMeter.id = 'combo-meter';
    Object.assign(this.comboMeter.style, {
      fontSize: '18px',
      fontWeight: 'bold',
      marginBottom: '10px',
      opacity: '0',
      transition: 'all 0.3s ease-out',
      transform: 'scale(1)',
    });
    this.container.appendChild(this.comboMeter);

    // Pigeon count
    this.pigeonText = document.createElement('div');
    this.pigeonText.id = 'pigeon-text';
    Object.assign(this.pigeonText.style, {
      fontSize: '18px',
      fontWeight: 'normal',
    });
    this.container.appendChild(this.pigeonText);

    // Mount to DOM
    document.body.appendChild(this.container);
  }

  /**
   * Subscribe to GameState events.
   */
  _subscribeToEvents() {
    // Store unsubscribe functions for cleanup
    this._unsubscribers = [];

    this._unsubscribers.push(
      this.state.on('xpChanged', (data) => this._onXPChanged(data))
    );

    this._unsubscribers.push(
      this.state.on('levelUp', (data) => this._onLevelUp(data))
    );

    this._unsubscribers.push(
      this.state.on('pigeonCollected', (data) => this._onPigeonCollected(data))
    );

    this._unsubscribers.push(
      this.state.on('comboChanged', (data) => this._onComboChanged(data))
    );

    this._unsubscribers.push(
      this.state.on('playerDamaged', (data) => this._onPlayerDamaged(data))
    );

    this._unsubscribers.push(
      this.state.on('playerHealed', (data) => this._onPlayerHealed(data))
    );
  }

  /**
   * Handle XP change event.
   * @param {{ xp: number, xpToNextLevel: number, progress: number }} data
   */
  _onXPChanged(data) {
    this._updateXP();
  }

  /**
   * Handle level up event.
   * @param {{ level: number, previousLevel: number }} data
   */
  _onLevelUp(data) {
    this._updateLevel();
    this._updateNextLevelLabel();
    this._flashLevelUp();
  }

  /**
   * Handle pigeon collected event.
   * @param {{ total: number, count: number, baseXP: number, rarity: string }} data
   */
  _onPigeonCollected(data) {
    this._updatePigeons();
    this._flashXPBarByRarity(data.rarity);
  }

  /**
   * Handle combo changed event.
   * @param {{ combo: number, isMaxCombo: boolean }} data
   */
  _onComboChanged(data) {
    this._updateComboMeter(data.combo, data.isMaxCombo);
  }

  /**
   * Handle player damaged event.
   * @param {{ damage: number, currentHealth: number, maxHealth: number, percentage: number }} data
   */
  _onPlayerDamaged(data) {
    this._updateHealth(data.currentHealth, data.maxHealth);
    this._flashHealthBar();
    this._flashDamageScreen();
  }

  /**
   * Handle player healed event.
   * @param {{ heal: number, currentHealth: number, maxHealth: number, percentage: number }} data
   */
  _onPlayerHealed(data) {
    this._updateHealth(data.currentHealth, data.maxHealth);
  }

  /**
   * Update level display.
   */
  _updateLevel() {
    this.levelText.textContent = `Level ${this.state.level}`;
  }

  /**
   * Update "Next Level" label.
   */
  _updateNextLevelLabel() {
    const { xpToNextLevel } = this.state;
    this.nextLevelLabel.textContent = `Next Level: ${xpToNextLevel} XP`;
  }

  /**
   * Update XP bar and text.
   */
  _updateXP() {
    const { xp, xpToNextLevel, xpProgress } = this.state;
    const percentage = xpProgress * 100;

    // Update bar width
    this.xpBarFill.style.width = `${percentage}%`;

    // Update text
    this.xpText.textContent = `${xp} / ${xpToNextLevel} XP`;

    // Update next level label
    this._updateNextLevelLabel();

    // Near level-up (above 80%)? Add pulse animation
    if (xpProgress > 0.8) {
      this.xpText.style.color = '#FFA500'; // Orange
      this.xpBarContainer.style.boxShadow = '0 0 20px rgba(255, 165, 0, 0.8)';
      
      // Add subtle pulse using CSS animation
      if (!this.xpBarContainer.style.animation) {
        this.xpBarContainer.style.animation = 'pulse 1s ease-in-out infinite';
      }
    } else {
      this.xpText.style.color = '#fff';
      this.xpBarContainer.style.boxShadow = 'none';
      this.xpBarContainer.style.animation = '';
    }
  }

  /**
   * Update pigeon count display.
   */
  _updatePigeons() {
    this.pigeonText.textContent = `🐦 Pigeons: ${this.state.totalPigeons}`;
  }

  /**
   * Update health bar and text.
   * @param {number} currentHealth - Current health
   * @param {number} maxHealth - Maximum health
   */
  _updateHealth(currentHealth, maxHealth) {
    const percentage = (currentHealth / maxHealth) * 100;

    // Update bar width
    this.healthBarFill.style.width = `${percentage}%`;

    // Update text
    this.healthText.textContent = `${currentHealth} / ${maxHealth} HP`;

    // Color coding based on health percentage
    if (percentage > 60) {
      this.healthBarFill.style.backgroundColor = '#4CAF50'; // Green
    } else if (percentage > 30) {
      this.healthBarFill.style.backgroundColor = '#FFA500'; // Orange
    } else {
      this.healthBarFill.style.backgroundColor = '#F44336'; // Red
    }

    // Add pulse animation when low health
    if (percentage <= 30 && percentage > 0) {
      if (!this.healthBarContainer.style.animation) {
        this.healthBarContainer.style.animation = 'pulse 1s ease-in-out infinite';
      }
    } else {
      this.healthBarContainer.style.animation = '';
    }
  }

  /**
   * Update combo meter display.
   * @param {number} combo - Current combo multiplier
   * @param {boolean} isMaxCombo - Is at max combo (10x)?
   */
  _updateComboMeter(combo, isMaxCombo) {
    if (combo <= 1) {
      // Hide combo meter if combo is 1x or less
      this.comboMeter.style.opacity = '0';
      this.comboMeter.style.transform = 'scale(0.8)';
      return;
    }

    // Show combo meter
    this.comboMeter.style.opacity = '1';
    this.comboMeter.textContent = `🔥 Combo x${combo}`;

    // Animate scale on combo increase (brief scale punch)
    this.comboMeter.style.transform = 'scale(1.2)';
    setTimeout(() => {
      this.comboMeter.style.transform = 'scale(1)';
    }, 150);

    // Max combo glow effect
    if (isMaxCombo) {
      this.comboMeter.style.color = '#FFD700'; // Gold
      this.comboMeter.style.textShadow = '0 0 10px #FFD700, 0 0 20px #FFA500, 2px 2px 4px rgba(0,0,0,0.8)';
    } else {
      this.comboMeter.style.color = '#fff';
      this.comboMeter.style.textShadow = '2px 2px 4px rgba(0,0,0,0.8)';
    }
  }

  /**
   * Flash level text on level up.
   */
  _flashLevelUp() {
    // Pulse animation
    this.levelText.style.fontSize = '48px';
    this.levelText.style.color = '#FFD700'; // Gold
    this.levelText.style.textShadow = '0 0 20px #FFD700, 2px 2px 4px rgba(0,0,0,0.8)';

    setTimeout(() => {
      this.levelText.style.fontSize = '32px';
      this.levelText.style.color = '#fff';
      this.levelText.style.textShadow = '2px 2px 4px rgba(0,0,0,0.8)';
    }, 500);
  }

  /**
   * Flash health bar red on damage.
   */
  _flashHealthBar() {
    // Add red glow
    this.healthBarContainer.style.boxShadow = '0 0 20px rgba(255, 0, 0, 0.8)';

    setTimeout(() => {
      this.healthBarContainer.style.boxShadow = 'none';
    }, 300);
  }

  /**
   * Flash red overlay on screen (damage feedback).
   */
  _flashDamageScreen() {
    // Flash red
    this.damageOverlay.style.backgroundColor = 'rgba(255, 0, 0, 0.3)';
    
    // Fade out after brief delay
    setTimeout(() => {
      this.damageOverlay.style.backgroundColor = 'rgba(255, 0, 0, 0)';
    }, 150);
  }

  /**
   * Flash XP bar based on rarity.
   * @param {string} rarity - 'normal', 'rare', 'epic'
   */
  _flashXPBarByRarity(rarity) {
    const originalColor = this.xpBarFill.style.backgroundColor;
    let flashColor;
    let flashDuration;

    switch (rarity) {
      case 'epic':
        flashColor = '#9C27B0'; // Purple
        flashDuration = 500;
        break;
      case 'rare':
        flashColor = '#2196F3'; // Light blue
        flashDuration = 400;
        break;
      case 'normal':
      default:
        flashColor = '#FFD700'; // Gold
        flashDuration = 200;
        break;
    }

    // Apply flash
    this.xpBarFill.style.backgroundColor = flashColor;

    setTimeout(() => {
      this.xpBarFill.style.backgroundColor = originalColor;
    }, flashDuration);
  }

  /**
   * Update loop (optional, for future frame-based animations).
   * @param {number} dt - Delta time
   */
  update(dt) {
    // Currently no per-frame updates needed
    // All animations are CSS-based (no setInterval)
  }

  /**
   * Clean up DOM and event listeners.
   */
  dispose() {
    // Unsubscribe from events
    for (const unsub of this._unsubscribers) {
      unsub();
    }
    this._unsubscribers = [];

    // Remove DOM element
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    
    // Remove damage overlay
    if (this.damageOverlay && this.damageOverlay.parentNode) {
      this.damageOverlay.parentNode.removeChild(this.damageOverlay);
    }

    console.log('[UISystem] Disposed - no DOM leaks');
  }
}
