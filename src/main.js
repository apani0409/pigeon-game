/**
 * Entry point – boots the game
 */
import { Loop } from './core/Loop.js';
import { GameState } from './core/GameState.js';
import { SceneManager } from './core/SceneManager.js';
import { PlayerSystem } from './systems/PlayerSystem.js';
import { InputSystem } from './systems/InputSystem.js';
import { PigeonSystem } from './systems/PigeonSystem.js';
import { UISystem } from './systems/UISystem.js';
import { DifficultySystem } from './systems/DifficultySystem.js';
import { EvolutionSystem } from './systems/EvolutionSystem.js';
import { LevelUpFXSystem } from './systems/LevelUpFXSystem.js';
import { ComboSystem } from './systems/ComboSystem.js';
import { SpawnSystem } from './systems/SpawnSystem.js';
import { PlayerPhysicsSystem } from './systems/PlayerPhysicsSystem.js';
import { HealthSystem } from './systems/HealthSystem.js';
import { BombSystem } from './systems/BombSystem.js';
import { ObstacleSystem } from './systems/ObstacleSystem.js';
import { DebugMenuSystem } from './systems/DebugMenuSystem.js';

// ── Initialize core systems ─────────────────────────────
const state = new GameState();
const loop = new Loop();
const sceneManager = new SceneManager('#game-canvas');

// ── Initialize player ───────────────────────────────────
const player = new PlayerSystem(sceneManager, state);
const input = new InputSystem(player);

// ── Initialize obstacle system ──────────────────────────
// Handles climbable boxes and collision detection
const obstacles = new ObstacleSystem(sceneManager, player);

// ── Initialize player physics ───────────────────────────
// Handles jump and gravity (manual integration)
const playerPhysics = new PlayerPhysicsSystem(player, state, obstacles);
// ── Initialize health system ─────────────────────────────────────
// Manages player health, damage, and invulnerability
const health = new HealthSystem(state, player);
// ── Initialize pigeon system ────────────────────────────
const pigeonConfig = {
  poolSize: 50,
  baseSpeed: 3,
  fleeDistance: 8,
  fleeSpeedMultiplier: 1.8,
  behaviorWeights: {
    idle: 0.4,
    flee: 0.0,
    zigzag: 0.3,
    flyup: 0.3,
  },
};
const pigeons = new PigeonSystem(sceneManager, player, state, pigeonConfig);

// ── Initialize difficulty system ────────────────────────
// Must be created AFTER PigeonSystem so it can update it
const difficulty = new DifficultySystem(state, pigeons);

// ── Initialize evolution system ─────────────────────────
// Handles Angel Ascension progression (visual + mechanical buffs)
const evolution = new EvolutionSystem(state, player, playerPhysics);

// ── Initialize level up FX system ───────────────────────
// Handles visual effects (flash, ring, particles, camera punch)
const levelUpFX = new LevelUpFXSystem(state, sceneManager, player);

// ── Initialize combo system ──────────────────────────────
// Tracks rapid pigeon collections and multiplies XP rewards
const combo = new ComboSystem(state, sceneManager, player);

// ── Initialize spawn system ──────────────────────────────
// Handles smart spawning with camera awareness and spawn caps
const spawner = new SpawnSystem(state, sceneManager, player, pigeons);

// ── Initialize bomb system ──────────────────────────────
// Spawns falling bombs that explode and damage player
const bombs = new BombSystem(sceneManager, player, health, state);

// ── Initialize UI ───────────────────────────────────────
const ui = new UISystem(state);

// ── Initialize debug menu ────────────────────────────────
// Developer tools (toggle with ` key)
const debugMenu = new DebugMenuSystem(state, evolution, health);

// ── GameState event listeners (for debugging) ───────────
state.on('xpChanged', ({ xp, xpToNextLevel, progress }) => {
  console.log(
    `[State] XP: ${xp}/${xpToNextLevel} (${(progress * 100).toFixed(0)}%)`
  );
});

state.on('levelUp', ({ level, previousLevel }) => {
  console.log(`[State] 🎉 LEVEL UP! ${previousLevel} → ${level}`);
  // EvolutionSystem handles visual transformation automatically
});

state.on('pigeonCollected', ({ total, count }) => {
  console.log(`[State] 🐦 Pigeon collected! Total: ${total}`);
  player.scalePunch(); // Visual feedback
});

state.on('comboChanged', ({ combo, isMaxCombo }) => {
  console.log(
    `[State] ${isMaxCombo ? '⚡ MAX COMBO!' : `🔥 Combo: ${combo}x`}`
  );
});

state.on('phaseChanged', ({ phase, previousPhase }) => {
  console.log(`[State] Phase: ${previousPhase ?? '?'} → ${phase}`);
});

state.on('playerDamaged', ({ damage, currentHealth, maxHealth }) => {
  console.log(`[State] 💥 Damage! -${damage} HP → ${currentHealth}/${maxHealth}`);
});

state.on('playerHealed', ({ heal, currentHealth, maxHealth }) => {
  console.log(`[State] 💚 Healed! +${heal} HP → ${currentHealth}/${maxHealth}`);
});

state.on('playerDied', () => {
  console.log('[State] 💀 PLAYER DIED!');
});

// ── Render system (draws scene every frame) ─────────────
const renderSystem = {
  update(dt) {
    sceneManager.render();
  },
};

// ── Register systems ────────────────────────────────────
loop.register(obstacles); // Obstacles BEFORE player physics
loop.register(playerPhysics); // Physics BEFORE player movement
loop.register(player);
loop.register(health);
loop.register(pigeons);
loop.register(evolution);
loop.register(levelUpFX);
loop.register(combo);
loop.register(spawner);
loop.register(bombs); // Bombs after spawner
loop.register(ui);
loop.register(debugMenu); // Debug menu last
loop.register(renderSystem);

// ── Start game ──────────────────────────────────────────
loop.start();
state.setPhase('playing');

// ── Initial pigeons (optional - continuous spawning will handle it) ──
// Spawn a few starter pigeons for immediate gameplay
for (let i = 0; i < 3; i++) {
  const angle = (i / 3) * Math.PI * 2;
  const x = Math.cos(angle) * 10;
  const z = Math.sin(angle) * 10;
  pigeons.spawn(x, 2, z);
}

console.log('[main] ✓ Game started');
console.log('[main] ✓ Use WASD to move, Space to jump');
console.log('[main] ✓ Jump on boxes to reach higher pigeons');
console.log('[main] ✓ Pigeons spawn continuously based on difficulty');
console.log('[main] ──────────────────────────────────────');
console.log('[main] �️  PRESS ` (BACKTICK) FOR DEBUG MENU');
console.log('[main] ──────────────────────────────────────');
console.log('[main] �🐦 Pigeon debug:');
console.log('[main]   __pigeons.spawn(0, 2, 0) or __pigeons.spawn(0, 2, 0, "epic")');
console.log('[main] 🪽 Evolution debug:');
console.log('[main]   __evolution.forceStageByLevel(5) - Jump to level 5 (Winged)');
console.log('[main]   __evolution.forceStageByLevel(9) - Jump to level 9 (Archangel + Flight)');
console.log('[main]   __evolution.nextStage() - Advance to next evolution stage');
console.log('[main]   __evolution.currentStageName - Check current stage');
console.log('[main] 💀 Health debug:');
console.log('[main]   __health.takeDamage(25) - Deal damage');
console.log('[main]   __health.heal(50) - Heal player');
console.log('[main] 📊 Other:');
console.log('[main]   __obstacles._obstacles.length - Check obstacle count');
console.log('[main]   __state.level - Current level');
console.log('[main] ──────────────────────────────────────');

// Expose to console for manual testing
window.__loop = loop;
window.__state = state;
window.__player = player;
window.__playerPhysics = playerPhysics;
window.__obstacles = obstacles;
window.__health = health;
window.__scene = sceneManager;
window.__pigeons = pigeons;
window.__ui = ui;
window.__difficulty = difficulty;
window.__evolution = evolution;
window.__levelUpFX = levelUpFX;
window.__combo = combo;
window.__spawner = spawner;
window.__bombs = bombs;
window.__debugMenu = debugMenu;
