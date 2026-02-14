Create a centralized GameState manager.

Store:
- XP
- Level
- Difficulty config
- Game phase
- Total pigeons collected

Add:
- addXP(amount)
- levelUp()
- subscribe(callback)

Use observer pattern so UI and systems react automatically.
