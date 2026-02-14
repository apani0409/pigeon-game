/**
 * SceneManager – Three.js initialization and lifecycle
 *
 * Handles:
 *   - Scene, camera, renderer setup
 *   - Canvas management
 *   - Window resize handling
 *   - Basic lighting
 *   - Render method (called by game loop)
 *
 * Usage:
 *   const sceneManager = new SceneManager('#game-canvas');
 *   sceneManager.render();  // Call every frame
 */

import * as THREE from 'three';

export class SceneManager {
  /**
   * @param {string} canvasSelector - CSS selector for the canvas element
   */
  constructor(canvasSelector = '#game-canvas') {
    this.canvas = document.querySelector(canvasSelector);
    if (!this.canvas) {
      throw new Error(`SceneManager: Canvas not found: ${canvasSelector}`);
    }

    // ── Scene ──
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb); // Sky blue
    this.scene.fog = new THREE.Fog(0x87ceeb, 50, 200);

    // ── Camera ──
    this.camera = new THREE.PerspectiveCamera(
      60, // FOV
      window.innerWidth / window.innerHeight, // Aspect
      0.1, // Near
      1000 // Far
    );
    this.camera.position.set(0, 10, 20);
    this.camera.lookAt(0, 0, 0);

    // ── Renderer ──
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // ── Lighting ──
    this._setupLights();

    // ── Ground plane ──
    this._createGround();

    // ── Resize handler ──
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  /**
   * Setup basic lighting (ambient + directional).
   */
  _setupLights() {
    // Ambient light for overall brightness
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);

    // Directional light (sun) with shadows
    const sun = new THREE.DirectionalLight(0xffffff, 0.8);
    sun.position.set(50, 100, 50);
    sun.castShadow = true;
    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;
    sun.shadow.camera.near = 0.1;
    sun.shadow.camera.far = 200;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    this.scene.add(sun);
  }

  /**
   * Create a simple ground plane.
   */
  _createGround() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.MeshStandardMaterial({
        color: 0x90ee90,
        roughness: 0.8,
        metalness: 0.2,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  /**
   * Handle window resize.
   */
  _onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  /**
   * Render the scene (call every frame).
   */
  render() {
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Cleanup (remove event listeners, dispose resources).
   */
  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
