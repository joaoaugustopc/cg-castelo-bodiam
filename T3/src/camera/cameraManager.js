import * as THREE from 'three';
import { OrbitControls } from '../../../build/jsm/controls/OrbitControls.js';
import { CONFIG } from '../core/config.js';

export const CameraMode = { FIRST_PERSON: 'first-person', ORBIT: 'orbit' };

export class CameraManager {
   constructor({ scene, renderer, controller }) {
      this.renderer = renderer;
      this.controller = controller;
      this.mode = CameraMode.FIRST_PERSON;

      const aspect = window.innerWidth / window.innerHeight;
      this.firstPersonCamera = controller.camera;
      this.orbitCamera = new THREE.PerspectiveCamera(CONFIG.camera.fov, aspect, CONFIG.camera.near, CONFIG.camera.far);
      scene.add(this.orbitCamera);

      this.orbit = null;
      this.savedState = null;
   }

   get activeCamera() {
      return this.mode === CameraMode.ORBIT ? this.orbitCamera : this.firstPersonCamera;
   }

   toggle() {
      if (this.mode === CameraMode.FIRST_PERSON) this.#enterOrbit();
      else this.#exitOrbit();
   }

   #enterOrbit() {
      this.savedState = this.controller.getState();
      const { position, yaw } = this.savedState;

      document.exitPointerLock();
      this.controller.setBlockerSuppressed(true);

      const { distance, height } = CONFIG.camera.orbit;
      this.orbitCamera.position.set(
         position.x + Math.sin(yaw) * distance,
         position.y + height,
         position.z + Math.cos(yaw) * distance
      );

      this.orbit = new OrbitControls(this.orbitCamera, this.renderer.domElement);
      this.orbit.target.copy(position);
      this.orbit.update();

      this.mode = CameraMode.ORBIT;
   }

   #exitOrbit() {
      this.orbit?.dispose();
      this.orbit = null;

      this.controller.setBlockerSuppressed(false);
      this.controller.setState(this.savedState);
      this.savedState = null;
      this.controller.lock();

      this.mode = CameraMode.FIRST_PERSON;
   }

   update() {
      if (this.mode === CameraMode.ORBIT) this.orbit?.update();
      return this.activeCamera;
   }

   onResize() {
      for (const cam of [this.firstPersonCamera, this.orbitCamera]) {
         cam.aspect = window.innerWidth / window.innerHeight;
         cam.updateProjectionMatrix();
      }
      this.renderer.setSize(window.innerWidth, window.innerHeight);
   }
}
