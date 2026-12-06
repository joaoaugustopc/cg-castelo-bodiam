import * as THREE from 'three';
import { Capsule } from '../../../build/jsm/math/Capsule.js';
import { CONFIG } from '../core/config.js';
import { isFloorNormal, damp } from './shapes.js';

export class PlayerBody {
   #substep = new THREE.Vector3();
   #stepMove = new THREE.Vector3();
   #horizontalMove = new THREE.Vector3();
   #verticalMove = new THREE.Vector3();
   #downRay = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
   #floorNormal = new THREE.Vector3();
   #probeMove = new THREE.Vector3();
   #capsuleBefore = new Capsule();
   #capsuleBlocked = new Capsule();
   #doorBox = new THREE.Box3();
   #lookDirection = new THREE.Vector3(0, 0, -1);
   #airTime = 0;
   #wasRamping = false;
   #landOffset = 0;
   #jumpBuffer = 0;
   #coyote = 0;
   #jumping = false;
   #lastFallSpeed = 0;

   constructor({ world, position = new THREE.Vector3(0, CONFIG.player.height, 0), doors = [] }) {
      this.world = world;
      this.doors = doors;
      const { radius, height } = CONFIG.player;

      this.capsule = new Capsule(
         position.clone().setY(position.y + radius),
         position.clone().setY(position.y + height - radius),
         radius
      );

      this.velocity = new THREE.Vector3();
      this.onGround = false;
      this.smoothedEyeY = position.y + CONFIG.player.eyeHeight;

      this.debugMesh = null;
   }

   teleport(position) {
      const { radius, height, eyeHeight } = CONFIG.player;
      this.capsule.start.set(position.x, position.y + radius, position.z);
      this.capsule.end.set(position.x, position.y + height - radius, position.z);
      this.velocity.set(0, 0, 0);
      this.onGround = false;
      this.smoothedEyeY = position.y + eyeHeight;
      this.#airTime = 0;
      this.#wasRamping = false;
      this.#landOffset = 0;
      this.#jumping = false;
      this.#jumpBuffer = 0;
      this.#coyote = 0;
      this.#lastFallSpeed = 0;
   }

   get position() {
      return this.capsule.start.clone().setY(this.capsule.start.y - this.capsule.radius);
   }

   getEyePosition(target = new THREE.Vector3()) {
      return target.set(this.capsule.start.x, this.smoothedEyeY, this.capsule.start.z);
   }

   requestJump() {
      this.#jumpBuffer = CONFIG.player.jumpBufferTime;
   }

   update(dt, desiredMove) {
      this.#tryJump(dt);
      this.#moveHorizontal(desiredMove);
      const wasOnGround = this.onGround;
      this.#moveVertical(dt);
      const landed = this.onGround && !wasOnGround;

      const { eyeHeight, landSmoothTime, landExcessRatio, maxFallEyeLag } = CONFIG.player;
      const eyeTarget = this.position.y + eyeHeight;

      if (desiredMove.x !== 0 || desiredMove.z !== 0) {
         this.#lookDirection.set(desiredMove.x, 0, desiredMove.z).normalize();
      }

      this.#airTime = this.onGround ? 0 : this.#airTime + dt;
      const landedFromJump = landed && this.#jumping;
      if (landed) this.#jumping = false;

      if (this.#airTime < landSmoothTime && !this.#jumping) {
         const rampTarget = this.#rampGroundY() + eyeHeight;
         if (!this.#wasRamping) {
            const { landDipPerSpeed, maxLandDip } = CONFIG.player;
            const dip = landed ? Math.min(this.#lastFallSpeed * landDipPerSpeed, maxLandDip) : 0;
            const lag = landedFromJump ? 0 : this.smoothedEyeY - rampTarget;
            this.#landOffset = lag - dip;
         }
         this.#landOffset = damp(this.#landOffset, 0, landSmoothTime, dt);
         this.smoothedEyeY = rampTarget + this.#landOffset;
      } else if (this.#jumping) {
         this.#landOffset = damp(this.#landOffset, 0, landSmoothTime, dt);
         this.smoothedEyeY = eyeTarget + this.#landOffset;
      } else {
         const damped = damp(this.smoothedEyeY, eyeTarget, landSmoothTime, dt);
         const lag = damped - eyeTarget;
         const allowed = THREE.MathUtils.clamp(lag, -maxFallEyeLag, maxFallEyeLag);
         const excessKept = Math.exp(-dt / (landSmoothTime * landExcessRatio));
         this.smoothedEyeY = eyeTarget + allowed + (lag - allowed) * excessKept;
      }

      this.#wasRamping = this.#airTime < landSmoothTime && !this.#jumping;
      this.#lastFallSpeed = Math.max(0, -this.velocity.y);
      if (this.debugMesh) this.#syncDebugMesh();
   }

   #tryJump(dt) {
      const { coyoteTime, gravity, jumpHeight } = CONFIG.player;
      this.#coyote = this.onGround ? coyoteTime : Math.max(0, this.#coyote - dt);
      if (this.#jumpBuffer <= 0) return;
      this.#jumpBuffer = Math.max(0, this.#jumpBuffer - dt);
      if (this.#coyote <= 0 || this.#jumping) return;

      this.velocity.y = Math.sqrt(2 * gravity * jumpHeight);
      this.onGround = false;
      this.#landOffset = this.smoothedEyeY - (this.position.y + CONFIG.player.eyeHeight);
      this.#jumping = true;
      this.#jumpBuffer = 0;
      this.#coyote = 0;
   }

   #floorHitBelow() {
      let distance = Infinity;
      const hit = this.world.rayIntersect(this.#downRay);
      if (hit) {
         hit.triangle.getNormal(this.#floorNormal);
         if (isFloorNormal(this.#floorNormal)) distance = hit.distance;
      }
      for (const blocker of this.doors) {
         const box = blocker.getBlockingBox(this.#doorBox);
         if (!box || this.#downRay.origin.y < box.max.y) continue;
         const boxDistance = this.world.rayBoxIntersect(this.#downRay, box);
         if (boxDistance !== false && boxDistance < distance) distance = boxDistance;
      }
      return distance === Infinity ? null : { distance };
   }

   #rampGroundY() {
      const { radius, stepHeight, rampWindow, rampSamples } = CONFIG.player;
      const feetY = this.capsule.start.y - radius;
      const reach = 2 * stepHeight;
      const originY = feetY + reach;
      const direction = this.#lookDirection;

      const heights = [];
      for (let i = 0; i < rampSamples; i++) {
         const offset = (i / (rampSamples - 1) - 0.5) * rampWindow;
         this.#downRay.origin.set(
            this.capsule.start.x + direction.x * offset,
            originY,
            this.capsule.start.z + direction.z * offset
         );

         const hit = this.#floorHitBelow();
         heights.push(hit ? originY - hit.distance : null);
      }

      const centerY = heights[Math.floor(rampSamples / 2)];
      if (centerY === null || centerY < feetY - 2 * stepHeight) return feetY;

      const half = (rampSamples - 1) / 2;
      let sum = 0;
      let weightSum = 0;
      for (let i = 0; i < rampSamples; i++) {
         const y = heights[i];
         const weight = 1 - Math.abs(i - half) / (half + 1);
         sum += weight * (y !== null && Math.abs(y - centerY) <= reach ? y : centerY);
         weightSum += weight;
      }
      return sum / weightSum;
   }

   #moveHorizontal(desiredMove) {
      const { stepHeight, airControl, skin } = CONFIG.player;

      this.#horizontalMove.copy(desiredMove);
      if (!this.onGround && airControl !== 1) this.#horizontalMove.multiplyScalar(airControl);

      const wanted = this.#horizontalMove.length();
      this.#capsuleBefore.copy(this.capsule);
      this.#moveAndCollide(this.#horizontalMove, true);

      if (!this.onGround || wanted === 0) return;
      const advanced = this.#horizontalDistanceFrom(this.#capsuleBefore);
      if (advanced >= wanted - skin) return;

      const rise = this.#ledgeRiseAhead();
      if (rise === null || rise <= 0 || rise > stepHeight) return;

      this.#capsuleBlocked.copy(this.capsule);
      this.capsule.copy(this.#capsuleBefore);

      this.#stepMove.set(0, rise + skin, 0);
      this.capsule.translate(this.#stepMove);
      this.#moveAndCollide(this.#horizontalMove, true);

      if (this.#horizontalDistanceFrom(this.#capsuleBefore) <= advanced) {
         this.capsule.copy(this.#capsuleBlocked);
      }
   }

   #ledgeRiseAhead() {
      const { stepHeight, groundTolerance } = CONFIG.player;
      const radius = this.capsule.radius;

      this.#probeMove.copy(this.#horizontalMove).setY(0);
      if (this.#probeMove.lengthSq() === 0) return null;
      this.#probeMove.normalize().multiplyScalar(radius + groundTolerance);

      const feetY = this.capsule.start.y - radius;
      this.#downRay.origin.copy(this.capsule.start).add(this.#probeMove);
      this.#downRay.origin.y = feetY + stepHeight + radius;

      const hit = this.#floorHitBelow();
      return hit ? this.#downRay.origin.y - hit.distance - feetY : null;
   }

   #moveVertical(dt) {
      const { gravity, maxFallSpeed, stepHeight } = CONFIG.player;

      this.velocity.y = Math.max(this.velocity.y - gravity * dt, -maxFallSpeed);
      this.#verticalMove.set(0, this.velocity.y * dt, 0);
      const startY = this.capsule.start.y;
      this.#moveAndCollide(this.#verticalMove, false);

      if (this.velocity.y > 0) {
         if (this.capsule.start.y - startY < this.#verticalMove.y * 0.5) this.velocity.y = 0;
         this.onGround = false;
         return;
      }

      this.onGround = this.#isOnGround();
      if (this.onGround) {
         this.velocity.y = 0;
         return;
      }

      if (this.velocity.y > 0) return;
      if (-this.velocity.y > Math.sqrt(2 * gravity * stepHeight)) return;

      const gap = this.#floorGap();
      if (gap === null || gap > stepHeight) return;

      this.#verticalMove.set(0, -gap, 0);
      this.capsule.translate(this.#verticalMove);
      this.onGround = true;
      this.velocity.y = 0;
   }

   #horizontalDistanceFrom(previous) {
      const dx = this.capsule.start.x - previous.start.x;
      const dz = this.capsule.start.z - previous.start.z;
      return Math.hypot(dx, dz);
   }

   #floorGap() {
      this.#downRay.origin.copy(this.capsule.start);
      const hit = this.#floorHitBelow();
      return hit ? hit.distance - this.capsule.radius : null;
   }

   #isOnGround() {
      const { groundTolerance } = CONFIG.player;

      const gap = this.#floorGap();
      if (gap !== null && gap <= groundTolerance) return true;

      this.#probeMove.set(0, -groundTolerance, 0);
      this.capsule.translate(this.#probeMove);
      const hit = this.world.capsuleIntersect(this.capsule);
      this.#probeMove.y = groundTolerance;
      this.capsule.translate(this.#probeMove);
      if (hit !== false && hit.normal.y > 0) return true;

      const rise = this.#ledgeRiseAhead();
      return rise !== null && Math.abs(rise) <= groundTolerance;
   }

   attachDebugMesh(scene) {
      if (!CONFIG.debug.showColliders) return;

      const { radius, height } = CONFIG.player;
      const geometry = new THREE.CapsuleGeometry(radius, height - 2 * radius, 4, 8);
      const material = new THREE.MeshBasicMaterial({ color: 0x00ff00, wireframe: true });
      this.debugMesh = new THREE.Mesh(geometry, material);
      this.#syncDebugMesh();
      scene.add(this.debugMesh);
   }

   #syncDebugMesh() {
      this.debugMesh.position.lerpVectors(this.capsule.start, this.capsule.end, 0.5);
   }

   #moveAndCollide(move, suppressUpPush) {
      const { maxCollisionStep } = CONFIG.player;
      const distance = move.length();
      if (distance === 0) return;

      const steps = Math.max(1, Math.ceil(distance / maxCollisionStep));
      const stepMove = this.#substep.copy(move).divideScalar(steps);
      for (let i = 0; i < steps; i++) {
         this.capsule.translate(stepMove);
         this.#resolveCollisions(suppressUpPush);
      }
   }

   #findCollision() {
      const worldHit = this.world.capsuleIntersect(this.capsule);
      if (worldHit) return worldHit;

      for (const door of this.doors) {
         const box = door.getBlockingBox(this.#doorBox);
         if (!box) continue;

         const doorHit = this.world.boxIntersect(this.capsule, box);
         if (doorHit) return doorHit;
      }

      return false;
   }

   #resolveCollisions(suppressUpPush) {
      const { collisionIterations, skin } = CONFIG.player;

      for (let i = 0; i < collisionIterations; i++) {
         const hit = this.#findCollision();
         if (!hit) return;

         const normal = hit.normal;

         if (suppressUpPush && normal.y > 0 && !isFloorNormal(normal)) {
            normal.y = 0;
            normal.normalize();
         }

         this.capsule.translate(normal.multiplyScalar(hit.depth + skin));
      }
   }
}
