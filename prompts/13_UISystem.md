Upgrade UISystem to include player health bar.

Add:

1. Health Bar UI

- Below XP bar.
- 300px width.
- Red background.
- Smooth width transition.
- Text overlay: "HP: current / max"

2. Event Subscriptions

Listen to:
- playerDamaged
- playerHealed
- playerDied

Update health bar accordingly.

3. Visual Feedback

- Flash screen red on damage.
- Pulse health bar when low (<25%).

4. Safety

- No memory leaks.
- Unsubscribe on dispose.
- Smooth CSS transitions.

After implementation:
- Show updated UISystem.js.
- Confirm health bar updates correctly.
- Confirm red flash works.
