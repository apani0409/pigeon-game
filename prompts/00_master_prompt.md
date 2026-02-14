You are a senior game architect and Three.js expert.

We are building a scalable, modular, potentially viral 3D web game using Three.js + Vite + vanilla JavaScript.

Game Core Concept:
- Third-person character that evolves visually as it collects pigeons.
- The more pigeons collected, the more powerful and visually impressive the character becomes.
- Difficulty scales dynamically.
- The game must feel satisfying, responsive, and addictive.

Design Principles:
- Modular architecture.
- Clean separation of concerns.
- Data-driven progression (no hardcoded if-else chains).
- All systems must be extendable.
- Visual feedback must be strong (particles, scale punch, glow, screen shake).
- Optimized for performance (object pooling, avoid unnecessary object creation).
- Designed to later support:
    - Rare pigeons
    - Abilities
    - Boss pigeons
    - Skins
    - Multiplayer
    - Mobile controls

Core Systems Required:
- Scene manager
- Player system
- Pigeon system
- Evolution system
- Difficulty scaling system
- Spawn manager
- FX manager (particles, glow, impact effects)
- UI manager
- Game state manager

Game Feel Requirements:
- Movement must feel smooth.
- Camera must lerp.
- Collection must feel satisfying (scale bounce + particles + sound-ready).
- Evolution must feel epic (slow motion + glow + camera punch).

Keep code readable.
Avoid overengineering.
Use clean ES6 modules.


Follow this structure: 

/src
  core/
    SceneManager.js
    GameState.js
    Loop.js

  systems/
    PlayerSystem.js
    PigeonSystem.js
    DifficultySystem.js
    EvolutionSystem.js
    SpawnSystem.js
    FXSystem.js
    UISystem.js

  entities/
    PlayerFactory.js
    PigeonFactory.js

  utils/
    math.js
    constants.js


🧬 PROGRESSION DESIGNED FOR VIRALITY

The secret is not just increasing difficulty.

It is about:

- Exaggerated visual rewards
- Radical character transformations
- Fast early progression pacing
- Frequent epic moments

Recommended progression curve:

Level 1 → 5 XP
Level 2 → 15 XP
Level 3 → 40 XP
Level 4 → 100 XP

Important:

The first evolutions must happen quickly.
This creates immediate engagement and hooks the player early.
