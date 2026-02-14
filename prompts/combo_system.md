Implement ComboSystem.

Requirements:

1. Create ComboSystem.js.
2. Listen to GameState 'pigeonCollected'.
3. Track time between collections.
4. If collected within 2 seconds → increment combo.
5. If timer expires → reset combo to 1.
6. Multiply XP reward by combo multiplier.
7. Emit 'comboChanged' event.
8. Display floating combo text near player.
9. Cap combo at 10x.
10. Clean, event-driven, no tight coupling.

All animations inside update(dt).
No global variables.
Memory safe.
Registered in Loop.
