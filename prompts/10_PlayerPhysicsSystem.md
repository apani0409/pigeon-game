Implement PlayerPhysicsSystem.

Goal:
Add vertical physics to the player (jump + gravity) without using a physics engine.

Core Features:

1. Physics State
- velocityY (number)
- gravity = -25
- baseJumpForce = 10
- terminalVelocity = -40
- grounded (boolean)

2. Behavior

- Apply gravity every frame:
  velocityY += gravity * dt

- Clamp velocityY to terminalVelocity.

- Update player.position.y using velocityY.

- Ground check:
  Floor level = y = 0

  If player.position.y <= 0:
    player.position.y = 0
    velocityY = 0
    grounded = true

  Else:
    grounded = false

3. Jump

- Space key triggers jump.
- Only allow jump if grounded === true.
- velocityY = baseJumpForce * difficultyConfig.jumpMultiplier

IMPORTANT:
- Add jumpMultiplier to difficultyConfig (default 1.0).
- Do NOT hardcode per level.
- Jump force must scale via difficulty system.

4. Architecture

- No globals.
- Manual integration only.
- Register to game loop.
- Clean event listener removal in dispose().

5. Safety

- No Y drift.
- No infinite velocity.
- No memory leaks.

After implementation:
- Show full PlayerPhysicsSystem.js.
- Confirm jump works.
- Confirm gravity works.
- Confirm no vertical drift.
