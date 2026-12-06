import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { createKeyMaterial } from '../world/materials.js';
import { events } from '../core/events.js';

export const KeyState = { HELD: 'held', GROUND: 'ground', CARRIED: 'carried', PLACED: 'placed' };

export class KeySystem {
   constructor({ scene, count }) {
      const { radius, segments } = CONFIG.keys;
      const geometry = new THREE.SphereGeometry(radius, segments, segments);
      this.keys = Array.from({ length: count }, (_, index) => {
         const mesh = new THREE.Mesh(geometry, createKeyMaterial(index));
         mesh.castShadow = true;
         mesh.visible = false;
         scene.add(mesh);
         return { index, mesh, state: KeyState.HELD, groundAt: null, phase: index * 1.7, pickup: 0 };
      });
      this.snapshot = null;
      this.hud = document.getElementById('keys');
      this.#buildHud();
   }

   get carriedCount() {
      return this.keys.filter((k) => k.state === KeyState.CARRIED).length;
   }

   get placedCount() {
      return this.keys.filter((k) => k.state === KeyState.PLACED).length;
   }

   get cheatActive() {
      return this.snapshot !== null;
   }

   drop(index, position, floorY) {
      const key = this.keys[index];
      key.groundAt = new THREE.Vector3(position.x, floorY + CONFIG.keys.floatHeight, position.z);
      if (key.state === KeyState.HELD) this.#setState(key, KeyState.GROUND);
   }

   hasCarried(index) {
      return this.keys[index]?.state === KeyState.CARRIED;
   }

   carriedIndices() {
      return this.keys.filter((k) => k.state === KeyState.CARRIED).map((k) => k.index);
   }

   takeCarried(index) {
      const key = this.keys.find((k) => k.state === KeyState.CARRIED && (index === undefined || k.index === index));
      if (!key) return null;
      this.#setState(key, KeyState.PLACED);
      return key;
   }

   toggleCheat() {
      if (!this.snapshot) {
         this.snapshot = this.keys.map((k) => k.state);
         for (const key of this.keys) if (key.state !== KeyState.PLACED) this.#setState(key, KeyState.CARRIED);
      } else {
         this.keys.forEach((key, i) => {
            if (key.state === KeyState.PLACED) return;
            const before = this.snapshot[i];
            this.#setState(key, before === KeyState.HELD && key.groundAt ? KeyState.GROUND : before);
         });
         this.snapshot = null;
      }
      this.#refreshHud();
   }

   update(dt, playerPosition) {
      const { pickupRadius, pickupHeight, bobAmplitude, bobSpeed, spinSpeed, pickupTime } = CONFIG.keys;
      for (const key of this.keys) {
         if (key.state === KeyState.GROUND) {
            key.phase += dt;
            key.mesh.position.copy(key.groundAt).setY(key.groundAt.y + bobAmplitude * Math.sin(key.phase * bobSpeed));
            key.mesh.rotation.y += spinSpeed * dt;
            const dx = playerPosition.x - key.groundAt.x;
            const dz = playerPosition.z - key.groundAt.z;
            const dy = key.groundAt.y - playerPosition.y;
            if (Math.hypot(dx, dz) < pickupRadius && dy > -pickupHeight && dy < pickupHeight) {
               this.#setState(key, KeyState.CARRIED);
               key.pickup = 1;
               events.emit('key:pickup', { index: key.index });
            }
         }
         if (key.pickup > 0) {
            key.pickup = Math.max(0, key.pickup - dt / pickupTime);
            key.mesh.visible = key.pickup > 0;
            key.mesh.scale.setScalar(key.pickup);
            key.mesh.position.y += dt * CONFIG.keys.pickupRise;
         }
      }
   }

   reset() {
      this.snapshot = null;
      for (const key of this.keys) {
         key.groundAt = null;
         this.#setState(key, KeyState.HELD);
      }
   }

   #setState(key, state) {
      key.state = state;
      key.pickup = 0;
      key.mesh.scale.setScalar(1);
      key.mesh.visible = state === KeyState.GROUND || state === KeyState.PLACED;
      if (state === KeyState.GROUND) key.mesh.position.copy(key.groundAt);
      this.#refreshHud();
   }

   #buildHud() {
      if (!this.hud) return;
      this.hud.innerHTML = '';
      this.slots = this.keys.map((key) => {
         const slot = document.createElement('span');
         slot.className = 'key-slot';
         slot.style.setProperty('--key-color', `#${key.mesh.material.color.getHexString()}`);
         this.hud.appendChild(slot);
         return slot;
      });
      this.#refreshHud();
   }

   #refreshHud() {
      if (!this.slots) return;
      this.keys.forEach((key, i) => {
         this.slots[i].dataset.state = key.state;
      });
      this.hud.classList.toggle('cheat', this.cheatActive);
   }
}
