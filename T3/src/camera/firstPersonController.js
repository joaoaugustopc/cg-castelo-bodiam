import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { damp } from '../collision/shapes.js';

export class FirstPersonController {
   #forward = new THREE.Vector3();
   #right = new THREE.Vector3();
   #targetVelocity = new THREE.Vector3();
   #blockerSuppressed = false;

   constructor({ camera, input, domElement }) {
      this.camera = camera;
      this.input = input;
      this.domElement = domElement;

      this.yaw = 0;
      this.pitch = 0;
      this.isLocked = false;

      this.camera.rotation.order = 'YXZ';

      this.desiredMove = new THREE.Vector3();
      this.velocity = new THREE.Vector3();
      this.sprintBlend = 0;

      this.blocker = document.getElementById('blocker');

      document.addEventListener('pointerlockchange', () => {
         this.isLocked = document.pointerLockElement === this.domElement;
         if (!this.#blockerSuppressed) this.blocker?.classList.toggle('hidden', this.isLocked);
      });

      document.addEventListener('pointerlockerror', () => {
         this.isLocked = false;
         this.blocker?.classList.remove('hidden');
      });
   }

   lock() {
      this.domElement.requestPointerLock();
   }

   setBlockerSuppressed(suppressed) {
      this.#blockerSuppressed = suppressed;
      if (suppressed) this.blocker?.classList.add('hidden');
   }

   update(dt) {
      if (!this.isLocked) {
         this.sprintBlend = 0;
         return this.desiredMove.set(0, 0, 0);
      }

      const { camera, input } = this;
      const { lookSensitivity, minPitch, maxPitch } = CONFIG.camera;

      this.yaw -= input.look.dx * lookSensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - input.look.dy * lookSensitivity, minPitch, maxPitch);
      camera.rotation.set(this.pitch, this.yaw, 0);

      const { move } = input;
      const forwardInput = (move.forward ? 1 : 0) - (move.backward ? 1 : 0);
      const rightInput = (move.right ? 1 : 0) - (move.left ? 1 : 0);

      this.#forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.#right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      const { walkSpeed, sprintMultiplier, sprintBlendTime } = CONFIG.player;
      const sprinting = move.sprint && forwardInput > 0;
      this.sprintBlend = damp(this.sprintBlend, sprinting ? 1 : 0, sprintBlendTime, dt);
      const speed = walkSpeed * (1 + (sprintMultiplier - 1) * this.sprintBlend);

      this.#targetVelocity.set(0, 0, 0);
      if (forwardInput !== 0 || rightInput !== 0) {
         this.#targetVelocity
            .addScaledVector(this.#forward, forwardInput)
            .addScaledVector(this.#right, rightInput)
            .normalize()
            .multiplyScalar(speed);
      }

      const rate = this.#targetVelocity.lengthSq() > 0 ? CONFIG.player.acceleration : CONFIG.player.damping;
      this.velocity.lerp(this.#targetVelocity, 1 - Math.exp(-rate * dt));

      return this.desiredMove.copy(this.velocity).multiplyScalar(dt);
   }

   resetMotion({ yaw = 0, pitch = 0 } = {}) {
      this.velocity.set(0, 0, 0);
      this.sprintBlend = 0;
      this.yaw = yaw;
      this.pitch = pitch;
      this.camera.rotation.set(pitch, yaw, 0);
   }

   getState() {
      return { position: this.camera.position.clone(), yaw: this.yaw, pitch: this.pitch };
   }

   setState({ position, yaw, pitch }) {
      this.camera.position.copy(position);
      this.yaw = yaw;
      this.pitch = pitch;
   }
}
