/**
 * PlayerSystem – Third-person character with movement
 *
 * Features:
 *   - WASD movement with smooth acceleration/deceleration
 *   - Third-person camera with lerp following
 *   - Simple stickman model (expandable via evolution)
 *   - Scale punch animation (ready for collection feedback)
 *
 * Depends on:
 *   - SceneManager (scene, camera)
 *   - GameState (injected, for future evolution triggers)
 *
 * Usage:
 *   const player = new PlayerSystem(sceneManager, gameState);
 *   player.update(deltaTime);
 */

import * as THREE from 'three';

export class PlayerSystem {
  /**
   * @param {import('./SceneManager.js').SceneManager} sceneManager
   * @param {import('./GameState.js').GameState} gameState
   */
  constructor(sceneManager, gameState) {
    this.scene = sceneManager.scene;
    this.camera = sceneManager.camera;
    this.state = gameState;

    // ── Player model ──
    this.mesh = this._createStickman();
    this.scene.add(this.mesh);

    // ── Movement state ──
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3();
    this.speed = 10; // Base movement speed
    this.acceleration = 40;
    this.deceleration = 25;

    // ── Input state (updated by InputSystem) ──
    this.input = { x: 0, z: 0 }; // -1 to 1 for each axis

    // ── Camera follow ──
    this.cameraOffset = new THREE.Vector3(0, 8, 15);
    this.cameraLerpSpeed = 5;
    this.cameraLookOffset = new THREE.Vector3(0, 2, 0);

    // ── Animation state ──
    this._scalePunchTimer = 0;
    this._scalePunchDuration = 0.15;
    this._baseScale = 1;
  }

  /**
   * Create a simple stickman using basic geometries.
   * @returns {THREE.Group}
   */
  _createStickman() {
    const group = new THREE.Group();

    const white = 0xffffff;
    const black = 0x000000;

    // Body (white cylinder)
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 2, 8),
      new THREE.MeshStandardMaterial({ color: white })
    );
    body.position.y = 1;
    body.castShadow = true;
    group.add(body);

    // Head (white sphere)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      new THREE.MeshStandardMaterial({ color: white })
    );
    head.position.y = 2.5;
    head.castShadow = true;
    group.add(head);

    // Eyes (small black spheres)
    const eyeGeom = new THREE.SphereGeometry(0.08, 8, 8);
    const eyeMat = new THREE.MeshStandardMaterial({ color: black });
    
    const leftEye = new THREE.Mesh(eyeGeom, eyeMat);
    leftEye.position.set(-0.15, 2.6, 0.4);
    group.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeom, eyeMat);
    rightEye.position.set(0.15, 2.6, 0.4);
    group.add(rightEye);

    // Arms (white cylinders)
    const armGeom = new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8);
    const armMat = new THREE.MeshStandardMaterial({ color: white });

    const leftArm = new THREE.Mesh(armGeom, armMat);
    leftArm.position.set(-0.6, 1.2, 0);
    leftArm.rotation.z = Math.PI / 6;
    leftArm.castShadow = true;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeom, armMat);
    rightArm.position.set(0.6, 1.2, 0);
    rightArm.rotation.z = -Math.PI / 6;
    rightArm.castShadow = true;
    group.add(rightArm);

    // Legs (white cylinders)
    const legGeom = new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8);
    const legMat = new THREE.MeshStandardMaterial({ color: white });

    const leftLeg = new THREE.Mesh(legGeom, legMat);
    leftLeg.position.set(-0.25, 0.1, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeom, legMat);
    rightLeg.position.set(0.25, 0.1, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    return group;
  }

  /**
   * Update input direction (called by InputSystem or main).
   * @param {number} x - Horizontal input (-1 to 1)
   * @param {number} z - Vertical input (-1 to 1)
   */
  setInput(x, z) {
    this.input.x = x;
    this.input.z = z;
  }

  /**
   * Trigger scale punch animation (for pigeon collection feedback).
   */
  scalePunch() {
    this._scalePunchTimer = this._scalePunchDuration;
  }

  /**
   * Main update loop.
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    this._updateMovement(dt);
    this._updateAnimation(dt);
    this._updateCamera(dt);
  }

  /**
   * Handle WASD movement with acceleration/deceleration.
   * @param {number} dt
   */
  _updateMovement(dt) {
    const inputMagnitude = Math.sqrt(this.input.x ** 2 + this.input.z ** 2);
    
    if (inputMagnitude > 0.01) {
      // Normalize input
      const inputX = this.input.x / inputMagnitude;
      const inputZ = this.input.z / inputMagnitude;

      // Accelerate toward input direction
      const targetVelX = inputX * this.speed;
      const targetVelZ = inputZ * this.speed;

      this.velocity.x += (targetVelX - this.velocity.x) * this.acceleration * dt;
      this.velocity.z += (targetVelZ - this.velocity.z) * this.acceleration * dt;
    } else {
      // Decelerate when no input
      this.velocity.x += (0 - this.velocity.x) * this.deceleration * dt;
      this.velocity.z += (0 - this.velocity.z) * this.deceleration * dt;
    }

    // Apply velocity to position
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // Update mesh position
    this.mesh.position.copy(this.position);

    // Rotate to face movement direction
    if (this.velocity.length() > 0.1) {
      const angle = Math.atan2(this.velocity.x, this.velocity.z);
      this.mesh.rotation.y = angle;
    }
  }

  /**
   * Handle animations (scale punch, etc).
   * @param {number} dt
   */
  _updateAnimation(dt) {
    if (this._scalePunchTimer > 0) {
      this._scalePunchTimer -= dt;

      // Bounce curve: scale up then back down
      const progress = 1 - this._scalePunchTimer / this._scalePunchDuration;
      const bounce = Math.sin(progress * Math.PI) * 0.2 + 1; // 1 → 1.2 → 1

      this.mesh.scale.setScalar(this._baseScale * bounce);
    } else {
      // Reset scale
      this.mesh.scale.setScalar(this._baseScale);
    }
  }

  /**
   * Smooth third-person camera follow.
   * @param {number} dt
   */
  _updateCamera(dt) {
    // Target camera position (behind and above player)
    const targetCameraPos = new THREE.Vector3()
      .copy(this.position)
      .add(this.cameraOffset);

    // Lerp camera position
    this.camera.position.lerp(targetCameraPos, this.cameraLerpSpeed * dt);

    // Look at player (slightly above for better view)
    const lookTarget = new THREE.Vector3()
      .copy(this.position)
      .add(this.cameraLookOffset);

    this.camera.lookAt(lookTarget);
  }
}
