Upgrade EvolutionSystem into an Angel Ascension progression system.

THEME:
The player evolves from a simple stick figure into an increasingly powerful angelic being.

The evolution must be:
- Visually progressive
- Mechanically progressive
- Data-driven
- Event-driven (triggered on levelUp)

Do NOT hardcode level switches.
Use configuration tables or evolution stages array.

--------------------------------------------------
STAGES
--------------------------------------------------

Stage 1 (Level 1–2) — Mortal
- Normal stickman.
- No special abilities.

Stage 2 (Level 3–4) — Awakened
- Slight glow aura (soft white emissive material).
- Small floating idle offset (+0.2 Y bob).
- Slight jump boost (1.1x jumpMultiplier).

Stage 3 (Level 5–6) — Winged
- Add procedural wings (simple planes or geometry).
- Wings flap slowly using sine animation.
- Gravity reduced by 20%.
- Air control slightly increased.

Stage 4 (Level 7–8) — Seraph
- Larger wings.
- Golden emissive glow.
- Player slowly hovers (base hover height = 1.0).
- Jump becomes short glide:
    When falling:
        gravity reduced by 50%.
        descent slower.

Stage 5 (Level 9+) — Archangel
- Full flight ability:
    Holding Space:
        Apply upward lift force.
    Holding Space in air:
        Maintain hover.
    Max flight height cap = 20 units.

- Add trailing light particles.
- Add soft ambient halo ring above head.
- Brief invulnerability on level up (1.5s).

--------------------------------------------------
MECHANICS
--------------------------------------------------

1. Modify PlayerPhysicsSystem dynamically:
   - Adjust gravityMultiplier
   - Adjust jumpMultiplier
   - Enable flightMode boolean

2. Flight Mode Behavior:
   If flightMode === true:
      Holding Space:
          velocityY += liftForce * dt
      Apply air drag
      Cap max altitude
      Smooth hover idle when no input

3. Visual FX:
   - Wings animated in update(dt)
   - Glow intensity scales with stage
   - Light source added for higher stages

--------------------------------------------------
ARCHITECTURE
--------------------------------------------------

- EvolutionSystem listens to levelUp.
- Determines stage based on level.
- Applies evolutionConfig to:
    - PlayerPhysicsSystem
    - DifficultySystem (optional buffs)
    - Visual mesh modifications
- No direct GameState mutation.
- No globals.
- All meshes disposed cleanly if replaced.

--------------------------------------------------
DATA STRUCTURE EXAMPLE
--------------------------------------------------

const stages = [
  {
    minLevel: 1,
    gravityMultiplier: 1.0,
    jumpMultiplier: 1.0,
    flightEnabled: false,
    glow: 0
  },
  {
    minLevel: 3,
    gravityMultiplier: 0.9,
    jumpMultiplier: 1.1,
    flightEnabled: false,
    glow: 0.2
  },
  ...
]

--------------------------------------------------
REQUIREMENTS
--------------------------------------------------

- Smooth interpolation between visual states (0.6s ease-out).
- No memory leaks.
- No hardcoded if(level === X).
- Fully event-driven.
- Compatible with existing LevelUpFXSystem.
- Wings must be procedural geometry (no external assets).

After implementation:

1. Show full updated EvolutionSystem.js.
2. Confirm gravity reduction works.
3. Confirm glide works.
4. Confirm full flight works at stage 5.
5. Confirm no console errors.
6. Confirm no memory leaks.
