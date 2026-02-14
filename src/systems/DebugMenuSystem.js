/**
 * DebugMenuSystem – In-game developer debug menu
 *
 * Responsibilities:
 *   - Display overlay debug panel with buttons
 *   - Quick level up / stage advancement
 *   - Toggle visibility with hotkey (backtick `)
 *   - Show current level and stage
 *
 * Does NOT:
 *   - Interfere with gameplay
 *   - Show in production builds
 *
 * Depends on:
 *   - GameState (modify level)
 *   - EvolutionSystem (force stages)
 *   - HealthSystem (heal/damage)
 *
 * Usage:
 *   const debugMenu = new DebugMenuSystem(state, evolution, health);
 *   // Press ` (backtick) to toggle
 */

export class DebugMenuSystem {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {import('./EvolutionSystem.js').EvolutionSystem} evolutionSystem
   * @param {import('./HealthSystem.js').HealthSystem} healthSystem
   */
  constructor(gameState, evolutionSystem, healthSystem) {
    this.state = gameState;
    this.evolution = evolutionSystem;
    this.health = healthSystem;
    
    this.visible = false;
    
    // Create UI
    this._createDebugMenu();
    
    // Listen for toggle hotkey (backtick)
    this._onKeyDown = this._handleKeyDown.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
    
    console.log('[DebugMenuSystem] Initialized - Press ` to toggle debug menu');
  }
  
  /**
   * Handle keyboard input for toggling menu
   */
  _handleKeyDown(event) {
    if (event.key === '`' || event.key === '~') {
      event.preventDefault();
      this.toggle();
    }
  }
  
  /**
   * Toggle menu visibility
   */
  toggle() {
    this.visible = !this.visible;
    this.container.style.display = this.visible ? 'block' : 'none';
    console.log(`[DebugMenuSystem] Menu ${this.visible ? 'shown' : 'hidden'}`);
  }
  
  /**
   * Create debug menu DOM
   */
  _createDebugMenu() {
    // Container
    this.container = document.createElement('div');
    this.container.id = 'debug-menu';
    Object.assign(this.container.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      backgroundColor: 'rgba(0, 0, 0, 0.85)',
      color: '#00ff00',
      fontFamily: 'monospace',
      fontSize: '12px',
      padding: '15px',
      borderRadius: '8px',
      border: '2px solid #00ff00',
      zIndex: '10000',
      display: 'none', // Hidden by default
      minWidth: '200px',
      boxShadow: '0 4px 8px rgba(0, 255, 0, 0.3)',
    });
    
    // Title
    const title = document.createElement('div');
    title.textContent = '🛠️ DEBUG MENU';
    Object.assign(title.style, {
      fontWeight: 'bold',
      fontSize: '14px',
      marginBottom: '10px',
      textAlign: 'center',
      borderBottom: '1px solid #00ff00',
      paddingBottom: '5px',
    });
    this.container.appendChild(title);
    
    // Current status
    this.statusText = document.createElement('div');
    Object.assign(this.statusText.style, {
      marginBottom: '10px',
      fontSize: '11px',
      color: '#88ff88',
    });
    this._updateStatus();
    this.container.appendChild(this.statusText);
    
    // Divider
    const divider1 = this._createDivider();
    this.container.appendChild(divider1);
    
    // Evolution section
    const evolutionLabel = this._createLabel('⚡ EVOLUTION');
    this.container.appendChild(evolutionLabel);
    
    const levelUpBtn = this._createButton('+1 Level', () => {
      this.evolution.forceStageByLevel(this.state.level + 1);
      this._updateStatus();
    });
    this.container.appendChild(levelUpBtn);
    
    const nextStageBtn = this._createButton('Next Stage', () => {
      this.evolution.nextStage();
      this._updateStatus();
    });
    this.container.appendChild(nextStageBtn);
    
    // Quick stage buttons
    const stageButtons = [
      { level: 1, name: 'Mortal' },
      { level: 3, name: 'Awakened' },
      { level: 5, name: 'Winged' },
      { level: 7, name: 'Seraph' },
      { level: 9, name: 'Archangel' },
    ];
    
    stageButtons.forEach(({ level, name }) => {
      const btn = this._createButton(`${name} (${level})`, () => {
        this.evolution.forceStageByLevel(level);
        this._updateStatus();
      }, true); // Compact style
      this.container.appendChild(btn);
    });
    
    // Divider
    const divider2 = this._createDivider();
    this.container.appendChild(divider2);
    
    // Health section
    const healthLabel = this._createLabel('💚 HEALTH');
    this.container.appendChild(healthLabel);
    
    const healBtn = this._createButton('Full Heal', () => {
      this.health.heal(100);
    });
    this.container.appendChild(healBtn);
    
    const damageBtn = this._createButton('Take 25 Damage', () => {
      this.health.takeDamage(25);
    });
    this.container.appendChild(damageBtn);
    
    // Divider
    const divider3 = this._createDivider();
    this.container.appendChild(divider3);
    
    // Instructions
    const instructions = document.createElement('div');
    instructions.textContent = 'Press ` to close';
    Object.assign(instructions.style, {
      fontSize: '10px',
      color: '#666',
      marginTop: '10px',
      textAlign: 'center',
    });
    this.container.appendChild(instructions);
    
    // Add to document
    document.body.appendChild(this.container);
  }
  
  /**
   * Create a button
   */
  _createButton(text, onClick, compact = false) {
    const button = document.createElement('button');
    button.textContent = text;
    Object.assign(button.style, {
      width: '100%',
      padding: compact ? '4px 8px' : '8px 12px',
      marginBottom: '5px',
      backgroundColor: '#003300',
      color: '#00ff00',
      border: '1px solid #00ff00',
      borderRadius: '4px',
      cursor: 'pointer',
      fontFamily: 'monospace',
      fontSize: compact ? '10px' : '11px',
      transition: 'all 0.2s',
    });
    
    button.addEventListener('mouseenter', () => {
      button.style.backgroundColor = '#005500';
      button.style.boxShadow = '0 0 8px rgba(0, 255, 0, 0.5)';
    });
    
    button.addEventListener('mouseleave', () => {
      button.style.backgroundColor = '#003300';
      button.style.boxShadow = 'none';
    });
    
    button.addEventListener('click', onClick);
    
    return button;
  }
  
  /**
   * Create a label
   */
  _createLabel(text) {
    const label = document.createElement('div');
    label.textContent = text;
    Object.assign(label.style, {
      fontWeight: 'bold',
      fontSize: '11px',
      marginTop: '8px',
      marginBottom: '5px',
      color: '#ffff00',
    });
    return label;
  }
  
  /**
   * Create a divider
   */
  _createDivider() {
    const divider = document.createElement('div');
    Object.assign(divider.style, {
      height: '1px',
      backgroundColor: '#004400',
      margin: '8px 0',
    });
    return divider;
  }
  
  /**
   * Update status display
   */
  _updateStatus() {
    if (!this.statusText) return;
    
    const level = this.state.level;
    const stage = this.evolution.currentStageName;
    const health = this.health.currentHealth;
    const maxHealth = this.health.maxHealth;
    
    this.statusText.innerHTML = `
      Level: <span style="color:#00ff00">${level}</span><br>
      Stage: <span style="color:#ffff00">${stage}</span><br>
      HP: <span style="color:#ff6666">${health}/${maxHealth}</span>
    `;
  }
  
  /**
   * Update loop (refresh status)
   */
  update(dt) {
    if (this.visible) {
      this._updateStatus();
    }
  }
  
  /**
   * Cleanup on destroy
   */
  destroy() {
    // Remove event listener
    window.removeEventListener('keydown', this._onKeyDown);
    
    // Remove DOM
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    
    console.log('[DebugMenuSystem] Destroyed');
  }
}
