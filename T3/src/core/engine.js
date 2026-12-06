import * as THREE from 'three';
import { initRenderer } from '../../../libs/util/util.js';

export function createEngine({ clearColor, maxDeltaTime, overlayLayer }) {
   const scene = new THREE.Scene();
   const renderer = initRenderer(clearColor);
   renderer.info.autoReset = false;
   let overlayEnabled = true;

   const resizeHandlers = [];

   function setOverlay(enabled) {
      overlayEnabled = enabled;
   }

   function renderOverlay(camera) {
      const { background } = scene;
      const { autoUpdate } = renderer.shadowMap;
      const mask = camera.layers.mask;
      scene.background = null;
      renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = false;
      camera.layers.set(overlayLayer);

      renderer.clearDepth();
      renderer.render(scene, camera);

      camera.layers.mask = mask;
      renderer.autoClear = true;
      renderer.shadowMap.autoUpdate = autoUpdate;
      scene.background = background;
   }

   function renderFrame(camera) {
      renderer.info.reset();
      renderer.render(scene, camera);
      if (overlayEnabled) renderOverlay(camera);
   }

   async function warmUp(camera, textures = []) {
      for (const texture of textures) if (texture.image) renderer.initTexture(texture);
      const hidden = [];
      scene.traverse((object) => {
         if (!object.visible) {
            hidden.push(object);
            object.visible = true;
         }
      });
      if (renderer.extensions?.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
      renderFrame(camera);
      for (const object of hidden) object.visible = false;
   }

   function onResize(handler) {
      resizeHandlers.push(handler);
   }

   function start(update) {
      let previous = null;

      function frame(now) {
         requestAnimationFrame(frame);

         const dt = previous === null ? 0 : Math.min((now - previous) / 1000, maxDeltaTime);
         previous = now;

         const camera = update(dt);
         if (camera) renderFrame(camera);
      }

      requestAnimationFrame(frame);
   }

   window.addEventListener('resize', () => {
      for (const handler of resizeHandlers) handler(renderer);
   }, false);

   return { scene, renderer, onResize, setOverlay, start, warmUp };
}
