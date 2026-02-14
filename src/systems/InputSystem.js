/**
 * InputSystem – Keyboard input handling
 *
 * Tracks WASD keys and converts them to normalized movement vector.
 * Updates PlayerSystem input state automatically.
 *
 * Features:
 *   - Keyboard event listeners (keydown/keyup)
 *   - Normalized input (-1 to 1 per axis)
 *   - Clean disposal
 *
 * Usage:
 *   const input = new InputSystem(playerSystem);
 *   // No update() needed – uses event listeners
 */

export class InputSystem {
  /**
   * @param {import('./PlayerSystem.js').PlayerSystem} player
   */
  constructor(player) {
    this.player = player;

    // Track key states
    this.keys = {
      w: false,
      a: false,
      s: false,
      d: false,
    };

    // Bind event handlers
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);

    // Attach listeners
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  /**
   * Handle keydown events.
   * @param {KeyboardEvent} e
   */
  _onKeyDown(e) {
    const key = e.key.toLowerCase();
    if (key in this.keys) {
      this.keys[key] = true;
      this._updatePlayerInput();
    }
  }

  /**
   * Handle keyup events.
   * @param {KeyboardEvent} e
   */
  _onKeyUp(e) {
    const key = e.key.toLowerCase();
    if (key in this.keys) {
      this.keys[key] = false;
      this._updatePlayerInput();
    }
  }

  /**
   * Convert key states to normalized input vector and send to player.
   */
  _updatePlayerInput() {
    let x = 0;
    let z = 0;

    if (this.keys.a) x -= 1;
    if (this.keys.d) x += 1;
    if (this.keys.w) z -= 1;
    if (this.keys.s) z += 1;

    this.player.setInput(x, z);
  }

  /**
   * Cleanup event listeners.
   */
  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }
}
