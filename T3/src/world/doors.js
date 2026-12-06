import * as THREE from 'three';
import { MATERIALS } from './materials.js';
import { CONFIG } from '../core/config.js';
import { applyBoxUV, swapUV } from './uvProjection.js';
import { events } from '../core/events.js';

function easeInOutCubic(t) {
   return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

export class Door {
   constructor({ object, closed, open, blockWidth = 0, blockHeight = 0, blockAnchor = null }) {
      this.object = object;
      this.closed = closed;
      this.open = open;
      this.t = 0;
      this.isOpening = false;

      this.anchorPosition = new THREE.Vector3();
      object.getWorldPosition(this.anchorPosition);

      this.blockAnchor = blockAnchor;
      if (this.blockAnchor) {
         this.blockAnchor.getWorldPosition(this.anchorPosition);
      }

      this.blockSize = new THREE.Vector2(blockWidth, blockHeight);

      this.#writePose(0);
   }

   get isBlocking() {
      return this.t < 0.5;
   }

   getBlockingBox(target = new THREE.Box3()) {
      const { blockThickness } = CONFIG.doors;
      const halfWidth = this.blockSize.x / 2;
      const halfThickness = blockThickness / 2;

      if (this.isBlocking) {
         target.min.set(this.anchorPosition.x - halfWidth, this.anchorPosition.y, this.anchorPosition.z - halfThickness);
         target.max.set(this.anchorPosition.x + halfWidth, this.anchorPosition.y + this.blockSize.y, this.anchorPosition.z + halfThickness);
         return target;
      }

      const leaf = this.object.children.find((c) => c.isMesh);
      if (!leaf) return null;

      this.object.updateMatrixWorld(true);

      const leafBox = new THREE.Box3().setFromObject(leaf);
      leafBox.min.z -= halfThickness;
      leafBox.max.z += halfThickness;
      target.copy(leafBox);
      return target;
   }

   update(dt, playerPosition) {
      const { openDistance, closeDistance, duration } = CONFIG.doors;
      const dx = playerPosition.x - this.anchorPosition.x;
      const dz = playerPosition.z - this.anchorPosition.z;
      const distance = Math.hypot(dx, dz);

      const wasOpening = this.isOpening;
      if (distance < openDistance) this.isOpening = true;
      else if (distance > closeDistance) this.isOpening = false;
      if (this.isOpening && !wasOpening && this.t === 0) events.emit('door:open', { position: this.anchorPosition });

      const direction = this.isOpening ? 1 : -1;
      this.t = THREE.MathUtils.clamp(this.t + (direction * dt) / duration, 0, 1);

      this.#writePose(easeInOutCubic(this.t));
   }

   reset() {
      this.t = 0;
      this.isOpening = false;
      this.#writePose(0);
   }

   #writePose(eased) {
      this.object.rotation.y = THREE.MathUtils.lerp(this.closed.rotationY, this.open.rotationY, eased);
   }
}

export class DoorSystem {
   constructor(doors = []) {
      this.doors = doors;
   }

   update(dt, playerPosition) {
      for (const door of this.doors) door.update(dt, playerPosition);
   }

   reset() {
      for (const door of this.doors) door.reset();
   }
}

export function createSwingLeaf({
   width,
   height = CONFIG.world.buildings.doorHeight,
   hingeSide = -1,
} = {}) {
   const hinge = new THREE.Group();
   const { swingThickness: thickness } = CONFIG.doors;

   const geometry = swapUV(applyBoxUV(new THREE.BoxGeometry(width, height, thickness), MATERIALS.wood.userData.tile ?? 1));
   const leaf = new THREE.Mesh(geometry, MATERIALS.wood);
   leaf.position.set(-hingeSide * (width / 2), height / 2, 0);
   hinge.add(leaf);

   const { strapHeight, strapInset, strapDepth } = CONFIG.doors;
   const strapGeometry = applyBoxUV(new THREE.BoxGeometry(width * 0.92, strapHeight, thickness + strapDepth), MATERIALS.iron.userData.tile ?? 1);
   for (const y of [strapInset, height - strapInset]) {
      const strap = new THREE.Mesh(strapGeometry, MATERIALS.iron);
      strap.position.y = y - height / 2;
      strap.castShadow = true;
      leaf.add(strap);
   }

   return { hinge, openRotationY: (-hingeSide * Math.PI) / 2 };
}
