Implement BombSystem.

Goal:
Add falling bombs that explode and damage the player.

Core Features:

1. Bomb Spawn

- Spawn bombs randomly around player.
- Spawn interval scales with difficultyConfig.bombSpawnRate.
- Bomb drops from height y = 15.

2. Bomb Physics

- Bomb falls using gravity.
- When bomb hits ground (y <= 0):
    trigger explosion.

3. Explosion

- Explosion radius = 4 units.
- If player distance <= radius:
    healthSystem.takeDamage(25)

- Visual FX:
    flash
    expanding sphere
    short camera shake

4. Cleanup

- Remove bomb mesh after explosion.
- Dispose geometry + material.
- No memory leaks.

5. Architecture

- Uses difficultyConfig for:
    bombSpawnRate
    bombDamage
    bombRadius

- No hardcoded values.
- Update inside loop.
- Event-driven if possible.

After implementation:
- Show BombSystem.js.
- Confirm bombs spawn.
- Confirm damage applies.
- Confirm cleanup works.
