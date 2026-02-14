Enhance Stage 2 (Awakened) to feel visually distinct.

Changes required:

Stage 2 must include:

1. Halo Ring (Small)
   - Thin torus geometry
   - Yellow emissive material (0xffe066)
   - Positioned above head
   - Slight rotation (0.8 rad/sec)

2. Subtle particle aura:
   - 8 small floating light particles orbiting slowly
   - Soft white/yellow
   - Very lightweight implementation
   - No heavy GPU usage

3. Slight scale increase:
   - Base scale = 1.1x
   - Head slightly larger (1.15x)

4. Soft glow point light:
   - Low intensity (0.3)
   - Warm white

Constraints:
- Must interpolate smoothly over 0.6s
- Must dispose halo and particles when stage changes
- No external assets
- No performance heavy particle system

After implementation:
- Confirm halo rotates.
- Confirm particles orbit.
- Confirm no memory leaks.
