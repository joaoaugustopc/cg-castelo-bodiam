import * as THREE from 'three';
import { CONFIG } from '../core/config.js';

const color = (css) => new THREE.Color(css);
const vec2 = ([x, y]) => new THREE.Vector2(x, y);

export class SkyDome {
   constructor({ scene, shaders, far, sunDir, moonDir, dayHorizon, nightHorizon }) {
      const { radiusRatio, segments: [widthSegments, heightSegments], day, night } = CONFIG.sky;
      const geometry = new THREE.SphereGeometry(far * radiusRatio, widthSegments, heightSegments);

      this.day = this.#sphere(geometry, shaders.vertex, shaders.day, {
         time: { value: 0 },
         opacity: { value: 1 },
         sunDir: { value: sunDir.clone().normalize() },
         sunGlow: { value: color(day.sunGlow) },
         sunDisc: { value: color(day.sunDisc) },
         sunDiscCos: { value: Math.cos(day.sunRadius) },
         horizonColor: { value: dayHorizon.clone() },
         zenithColor: { value: color(day.zenith) },
         cloudColor: { value: color(day.cloudColor) },
         wind: { value: vec2(day.wind) },
         cloudScale: { value: day.cloudScale },
         coverage: { value: day.coverage },
         softness: { value: day.softness },
      }, CONFIG.sky.renderOrder.day);

      this.night = this.#sphere(geometry, shaders.vertex, shaders.night, {
         time: { value: 0 },
         opacity: { value: 1 },
         moonDir: { value: moonDir.clone().normalize() },
         moonGlow: { value: color(night.moonGlow) },
         moonDisc: { value: color(night.moonDisc) },
         moonDiscCos: { value: Math.cos(night.moonRadius) },
         horizonColor: { value: nightHorizon.clone() },
         zenithColor: { value: color(night.zenith) },
         cloudColor: { value: color(night.cloudColor) },
         wind: { value: vec2(night.wind) },
         cloudScale: { value: night.cloudScale },
         starDensity: { value: night.starDensity },
         starChance: { value: night.starChance },
         starSpin: { value: night.starSpin },
         twinkleSpeed: { value: night.twinkleSpeed },
         celestialAxis: { value: new THREE.Vector3(0, Math.sin(night.poleElevation), Math.cos(night.poleElevation)) },
      }, CONFIG.sky.renderOrder.night);

      scene.add(this.day, this.night);
      this.time = 0;
   }

   #sphere(geometry, vertexShader, fragmentShader, uniforms, renderOrder) {
      const material = new THREE.ShaderMaterial({
         vertexShader,
         fragmentShader,
         uniforms,
         side: THREE.BackSide,
         transparent: true,
         depthWrite: false,
         fog: false,
      });
      material.userData.shader = 'sky';
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'ceu';
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      mesh.onBeforeRender = (renderer, scene, camera) => {
         mesh.position.setFromMatrixPosition(camera.matrixWorld);
         mesh.updateMatrixWorld();
      };
      return mesh;
   }

   update(dt, nightFactor) {
      this.time += dt;
      this.day.material.uniforms.time.value = this.time;
      this.night.material.uniforms.time.value = this.time;
      this.day.material.uniforms.opacity.value = 1 - nightFactor;
      this.day.visible = nightFactor < 1;
      this.night.visible = nightFactor > 0;
   }
}
