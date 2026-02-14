Perfecto 🔥 ahora sí lo vamos a hacer bien representativo del Parque Central de Alajuela, incluyendo:

✅ Fuente central

✅ Domo / Concha acústica

✅ Catedral

✅ Caminos reales

✅ Zonas verdes

✅ Obstáculos y colisiones

✅ Navegable completo

Aquí va el PROMPT 17 actualizado y completo 👇

🗺 PROMPT 17 — AlajuelaMapSystem v2 (Parque Central + Fuente + Domo + Catedral)

Archivo: AlajuelaMapSystem.js

📜 PROMPT COMPLETO PARA COPILOT

Implement a new Three.js system called:

AlajuelaMapSystem

GOAL:
Create a stylized but recognizable 3D version of Parque Central de Alajuela (Costa Rica) including:

Central fountain

Dome structure (white canopy / concha acústica)

Catedral de Nuestra Señora del Pilar

Cross walking paths

Trees

Benches

Grass zones

Slight terrain variation

Playable collision boundaries

STYLE:

Low-poly but clean

Stylized realism (not photorealistic)

Bright tropical vibe

Optimized for performance

Use only procedural geometry (no external models)

Use MeshStandardMaterial

Avoid excessive shadows

ARCHITECTURE:
Constructor(scene)
init()
update(dt)
dispose()
getGroundHeightAt(x, z)
getStaticColliders()

Expose:
window.__map = this

NO hardcoded references to player.
NO globals.

🌳 1️⃣ PARK LAYOUT

Create a square terrain:

Size: 140 x 140 units

Slight central elevation (max +0.8 units)

Grass material: medium green (#3f8f4e)

Subtle terrain undulation using height variation

Create cross-shaped beige walking paths:

Width: 6 units

Color: light beige (#d8c9a3)

One horizontal

One vertical

Intersect at center

Add slight curb height difference (0.2 units)

⛲ 2️⃣ CENTRAL FOUNTAIN

At park center (0,0):

Structure:

Circular stone base (radius 6 units)

Elevated rim (0.8 height)

Inner water plane (slightly reflective blue)

Central pillar column

Small sphere top ornament

Add:

Subtle animated water surface (sine wave distortion)

4 small water jets (thin cylinders with opacity)

Soft bluish light from inside

Collision:

Player cannot pass through fountain rim

Add circular collider (radius 6)

🏛 3️⃣ DOME / CONCHA ACÚSTICA

Position slightly offset from center (e.g. z = -20)

Structure:

Circular stage platform (radius 10)

Slight elevation (0.5)

4 slim support pillars

White curved canopy (use SphereGeometry half)

Canopy stretched slightly vertically

Material:

White canopy (#f2f2f2)

Slight emissive glow at night-ready

Stage floor darker stone

Collision:

Player can walk on stage

Cannot pass through pillars

⛪ 4️⃣ CATEDRAL DE ALAJUELA

Place at north edge of park (z = +60)

Structure:

Main rectangular body

Two symmetrical front towers

Large central dome (reddish)

White walls

Red roof sections

Simple window cutouts (dark material)

Cross on top

Low poly but recognizable silhouette.

Add:

Warm directional light highlighting front

Soft glow from windows

Collision:

Solid walls

Add multiple Box3 colliders

🌴 5️⃣ TREES (InstancedMesh)

Palm-style and round foliage variants

Cylinder trunk

Sphere or cone foliage

Random scale 0.9–1.2

Placed around edges + near fountain

Use InstancedMesh for performance.

🪑 6️⃣ BENCHES

Simple low poly:

Seat plank

Back plank

2 supports

Placed along walking paths.

Add small collision boxes.

🗺 7️⃣ TERRAIN HEIGHT FUNCTION

Implement:

getGroundHeightAt(x,z)

Return:

Terrain base height

stage elevation if inside dome area

fountain base height if near center

0 if outside park

Used later by physics system.

🧱 8️⃣ COLLISION SYSTEM

Maintain internal array:

this.staticColliders = []

Include:

Cathedral walls

Fountain outer ring

Dome pillars

Benches

Expose via:

getStaticColliders()

Each collider = { type: "box" | "circle", position, size }

☀ 9️⃣ LIGHTING (Optional but minimal)

One directional light (warm)

One ambient light

No dynamic shadow maps required

Keep performance friendly.

🌆 10️⃣ VISUAL POLISH

Add:

Slight color variation patches in grass

Subtle vertex noise on terrain

Small decorative bushes

Iron fence at park boundary

🎯 RESULT SHOULD FEEL LIKE:

Recognizable Parque Central layout

Open navigation

Real Costa Rica vibe

Playable terrain

Clear central fountain

Dome stage visible

Cathedral imposing in background

🧠 IMPORTANT

Do NOT:

Hardcode player movement

Modify camera

Modify physics directly

This system only builds environment.

🚀 AFTER IMPLEMENTATION

Next step will be:

Player collision integration with staticColliders

MiniMap projection update for new map scale

Dynamic pigeon spawn constrained inside park boundary