Implement ObstacleSystem.

Goal:
Add climbable boxes and map relief.

Core Features:

1. Generate Obstacles

- Random boxes scattered in map.
- Different heights (1–4 units).
- Static meshes.

2. Collision Logic

Player cannot pass through obstacles.

Implement simple AABB collision:

If player overlaps:
    resolve position so player stands on top if above.
    block horizontal movement if side collision.

3. Vertical Interaction

If player jumps onto box:
    player becomes grounded on box top.
    new floor height = box.height

4. Architecture

- No physics engine.
- Manual collision checks.
- No memory leaks.
- Dispose cleanly.

After implementation:
- Show ObstacleSystem.js.
- Confirm player can jump on boxes.
- Confirm player cannot pass through.
dwd