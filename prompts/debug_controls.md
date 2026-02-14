Add developer debug controls to EvolutionSystem.

Requirements:

1. Add method:
   forceStageByLevel(levelNumber)

   - Sets GameState.level directly (without XP grind)
   - Triggers stage recalculation
   - Applies evolution immediately
   - Does NOT break difficulty system
   - Emits levelUp event properly

2. Add method:
   nextStage()

   - Increments to next evolution stage minimum level
   - Automatically applies stage
   - Logs stage name to console

3. Add global dev reference in main.js:
   window.__evolution = evolutionSystemInstance;

4. Add console usage instructions:
   __evolution.forceStageByLevel(5)
   __evolution.nextStage()

5. Must NOT:
   - Cause infinite loops
   - Break GameState XP system
   - Duplicate event listeners

After implementation:
- Show updated EvolutionSystem.js debug section.
