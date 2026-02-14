Implement HealthSystem.

Goal:
Add player health with damage, invulnerability frames, and death handling.

Core Features:

1. Health State

- maxHealth = 100
- currentHealth = 100
- invulnerable = false
- invulnerabilityDuration = 1.0 seconds
- invulTimer

2. Methods

takeDamage(amount):
  - If invulnerable → ignore
  - Subtract health
  - Clamp at 0
  - Trigger invulnerability
  - Emit 'playerDamaged'
  - If health <= 0:
      emit 'playerDied'

heal(amount):
  - Increase health
  - Clamp at maxHealth
  - Emit 'playerHealed'

3. Update(dt)

- If invulnerable:
    invulTimer -= dt
    When <= 0:
        invulnerable = false

4. Visual Hook

- On damage:
    briefly flash player material red

5. Architecture

- Event-driven.
- No globals.
- Clean disposal.
- Integrated with GameState.

After implementation:
- Show HealthSystem.js.
- Confirm damage works.
- Confirm invulnerability works.
- Confirm death event fires.
