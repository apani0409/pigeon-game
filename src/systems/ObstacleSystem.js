/**
 * ObstacleSystem – Climbable boxes and map relief
 *
 * Responsibilities:
 *   - Generate random boxes scattered in map
 *   - Different heights (1-4 units) for vertical gameplay
 *   - AABB collision detection with player
 *   - Resolve collisions (stand on top, block sides)
 *   - Update player ground height dynamically
 *
 * Does NOT:
 *   - Use external physics engine
 *   - Handle pigeon collisions
 *   - Modify player position directly (returns collision data)
 *
 * Depends on:
 *   - SceneManager (scene for meshes)
 *   - PlayerSystem (position for collision checks)
 *
 * Usage:
 *   const obstacles = new ObstacleSystem(sceneManager, playerSystem);
 *   obstacles.update(dt); // Check collisions
 */

import * as THREE from 'three';

// ── Obstacle Configuration ────────────────────────────────
const OBSTACLE_CONFIG = {
  count: 15,                  // Number of boxes to spawn
  minHeight: 1,               // Minimum box height
  maxHeight: 4,               // Maximum box height
  baseSize: 2,                // Base width/depth of boxes
  sizeVariation: 1,           // Random size variation (±)
  spawnRadius: 30,            // Radius to spawn boxes around origin
  minDistanceFromOrigin: 5,   // Minimum distance from player spawn
  
  // Visuals
  boxColor: 0x8B4513,         // Brown
  edgeColor: 0x000000,        // Black edges
};

// ── Individual Obstacle Box ────────────────────────────────

class Obstacle {
  /**
   * @param {THREE.Scene} scene 
   * @param {THREE.Vector3} position 
   * @param {number} width 
   * @param {number} height 
   * @param {number} depth 
   */
  constructor(scene, position, width, height, depth) {
    this.scene = scene;
    this.position = position.clone();
    this.width = width;
    this.height = height;
    this.depth = depth;
    
    // AABB bounds for collision
    this.min = new THREE.Vector3(
      position.x - width / 2,
      position.y,
      position.z - depth / 2
    );
    this.max = new THREE.Vector3(
      position.x + width / 2,
      position.y + height,
      position.z + depth / 2
    );
    
    // Create box mesh
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const material = new THREE.MeshStandardMaterial({
      color: OBSTACLE_CONFIG.boxColor,
      roughness: 0.8,
      metalness: 0.2,
    });
    
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.set(position.x, position.y + height / 2, position.z);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    
    // Add edge wireframe for visual clarity
    const edges = new THREE.EdgesGeometry(geometry);
    const lineMaterial = new THREE.LineBasicMaterial({
      color: OBSTACLE_CONFIG.edgeColor,
      linewidth: 2,
    });
    const wireframe = new THREE.LineSegments(edges, lineMaterial);
    this.mesh.add(wireframe);
    
    scene.add(this.mesh);
    
    this.geometry = geometry;
    this.material = material;
    this.edges = edges;
    this.lineMaterial = lineMaterial;
  }
  
  /**
   * Check AABB collision with player
   * @param {THREE.Vector3} playerPos 
   * @param {number} playerRadius 
   * @returns {boolean}
   */
  intersects(playerPos, playerRadius = 0.5) {
    // Expand player position to AABB
    const playerMin = new THREE.Vector3(
      playerPos.x - playerRadius,
      playerPos.y,
      playerPos.z - playerRadius
    );
    const playerMax = new THREE.Vector3(
      playerPos.x + playerRadius,
      playerPos.y + 2, // Player height ~2 units
      playerPos.z + playerRadius
    );
    
    // AABB overlap test
    return (
      this.min.x <= playerMax.x &&
      this.max.x >= playerMin.x &&
      this.min.y <= playerMax.y &&
      this.max.y >= playerMin.y &&
      this.min.z <= playerMax.z &&
      this.max.z >= playerMin.z
    );
  }
  
  /**
   * Resolve collision and return corrected position
   * @param {THREE.Vector3} playerPos 
   * @param {THREE.Vector3} previousPos 
   * @param {number} playerRadius 
   * @returns {{ position: THREE.Vector3, groundHeight: number, isGrounded: boolean }}
   */
  resolveCollision(playerPos, previousPos, playerRadius = 0.5) {
    const correctedPos = playerPos.clone();
    let groundHeight = 0;
    let isGrounded = false;
    
    // Calculate overlap on each axis
    const playerMin = new THREE.Vector3(
      playerPos.x - playerRadius,
      playerPos.y,
      playerPos.z - playerRadius
    );
    const playerMax = new THREE.Vector3(
      playerPos.x + playerRadius,
      playerPos.y + 2,
      playerPos.z + playerRadius
    );
    
    const overlapX = Math.min(playerMax.x - this.min.x, this.max.x - playerMin.x);
    const overlapY = Math.min(playerMax.y - this.min.y, this.max.y - playerMin.y);
    const overlapZ = Math.min(playerMax.z - this.min.z, this.max.z - playerMin.z);
    
    // Find smallest overlap (axis of least penetration)
    const minOverlap = Math.min(overlapX, overlapY, overlapZ);
    
    // Vertical collision (player landing on top or hitting bottom)
    if (minOverlap === overlapY) {
      if (playerPos.y < this.max.y && previousPos.y >= this.max.y - 0.5) {
        // Player is above box - land on top
        correctedPos.y = this.max.y;
        groundHeight = this.max.y;
        isGrounded = true;
      } else if (playerPos.y + 2 > this.min.y && previousPos.y + 2 <= this.min.y) {
        // Player hit bottom of box (head collision)
        correctedPos.y = this.min.y - 2;
      }
    }
    // Horizontal collision (X axis)
    else if (minOverlap === overlapX) {
      if (playerPos.x < this.position.x) {
        correctedPos.x = this.min.x - playerRadius;
      } else {
        correctedPos.x = this.max.x + playerRadius;
      }
    }
    // Horizontal collision (Z axis)
    else if (minOverlap === overlapZ) {
      if (playerPos.z < this.position.z) {
        correctedPos.z = this.min.z - playerRadius;
      } else {
        correctedPos.z = this.max.z + playerRadius;
      }
    }
    
    return { position: correctedPos, groundHeight, isGrounded };
  }
  
  /**
   * Cleanup obstacle mesh
   */
  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
    this.edges.dispose();
    this.lineMaterial.dispose();
  }
}

// ── Main System ─────────────────────────────────────────

export class ObstacleSystem {
  /**
   * @param {SceneManager} sceneManager 
   * @param {PlayerSystem} playerSystem 
   */
  constructor(sceneManager, playerSystem) {
    this._scene = sceneManager;
    this._player = playerSystem;
    
    // Active obstacles
    this._obstacles = [];
    
    // Previous player position for collision resolution
    this._previousPlayerPos = new THREE.Vector3();
    
    // Current ground height (for PlayerPhysicsSystem)
    this.currentGroundHeight = 0;
    
    // Generate initial obstacles
    this._generateObstacles();
    
    console.log('[ObstacleSystem] Initialized with', this._obstacles.length, 'obstacles');
  }
  
  /**
   * Generate random obstacles across the map
   */
  _generateObstacles() {
    const config = OBSTACLE_CONFIG;
    
    for (let i = 0; i < config.count; i++) {
      // Random position within spawn radius
      const angle = Math.random() * Math.PI * 2;
      const distance = config.minDistanceFromOrigin + Math.random() * (config.spawnRadius - config.minDistanceFromOrigin);
      
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      
      // Random dimensions
      const width = config.baseSize + (Math.random() - 0.5) * config.sizeVariation;
      const depth = config.baseSize + (Math.random() - 0.5) * config.sizeVariation;
      const height = config.minHeight + Math.random() * (config.maxHeight - config.minHeight);
      
      const position = new THREE.Vector3(x, 0, z);
      
      const obstacle = new Obstacle(
        this._scene.scene,
        position,
        width,
        height,
        depth
      );
      
      this._obstacles.push(obstacle);
    }
  }
  
  /**
   * Check collisions and resolve player position
   * @param {number} dt - Delta time
   */
  update(dt) {
    const playerPos = this._player.position.clone();
    let resolvedPos = playerPos.clone();
    let maxGroundHeight = 0;
    let isOnObstacle = false;
    
    // Check all obstacles for collision
    for (const obstacle of this._obstacles) {
      if (obstacle.intersects(playerPos)) {
        const result = obstacle.resolveCollision(
          resolvedPos,
          this._previousPlayerPos,
          0.5 // Player radius
        );
        
        resolvedPos.copy(result.position);
        
        if (result.isGrounded) {
          maxGroundHeight = Math.max(maxGroundHeight, result.groundHeight);
          isOnObstacle = true;
        }
      }
    }
    
    // Update player position if collision occurred
    if (!resolvedPos.equals(playerPos)) {
      this._player.position.copy(resolvedPos);
    }
    
    // Update ground height for physics system
    this.currentGroundHeight = isOnObstacle ? maxGroundHeight : 0;
    
    // Store previous position for next frame
    this._previousPlayerPos.copy(resolvedPos);
  }
  
  /**
   * Get current ground height under player
   * Used by PlayerPhysicsSystem to determine floor level
   * @returns {number}
   */
  getGroundHeight() {
    return this.currentGroundHeight;
  }
  
  /**
   * Check if player is standing on an obstacle
   * @returns {boolean}
   */
  isPlayerOnObstacle() {
    return this.currentGroundHeight > 0;
  }
  
  /**
   * Cleanup all obstacles
   */
  destroy() {
    this._obstacles.forEach(obstacle => obstacle.dispose());
    this._obstacles = [];
    
    console.log('[ObstacleSystem] Destroyed - all obstacles cleaned up');
  }
}
