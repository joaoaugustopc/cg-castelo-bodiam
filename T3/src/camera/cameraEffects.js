import { CONFIG } from '../core/config.js';
import { damp } from '../collision/shapes.js';

export class CameraEffects {
   #phase = 0;
   #amplitude = 0;

   constructor({ camera }) {
      this.camera = camera;
      this.baseFov = camera.fov;
   }

   update(dt, { sprintBlend, speed, onGround }) {
      const { sprintFovKick, fovSmoothTime, headBob } = CONFIG.camera;

      const fov = damp(this.camera.fov, this.baseFov + sprintFovKick * sprintBlend, fovSmoothTime, dt);
      if (Math.abs(fov - this.camera.fov) > 1e-3) {
         this.camera.fov = fov;
         this.camera.updateProjectionMatrix();
      }

      const walking = onGround && speed > headBob.minSpeed;
      const target = walking ? headBob.walkAmplitude + (headBob.sprintAmplitude - headBob.walkAmplitude) * sprintBlend : 0;
      this.#amplitude = damp(this.#amplitude, target, headBob.smoothTime, dt);
      if (walking) this.#phase = (this.#phase + (speed * dt * Math.PI * 2) / headBob.strideLength) % (Math.PI * 2);
      if (!walking && this.#amplitude < 1e-4) this.#phase = 0;
      return -this.#amplitude * Math.sin(this.#phase);
   }

   reset() {
      this.#amplitude = 0;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
   }
}
