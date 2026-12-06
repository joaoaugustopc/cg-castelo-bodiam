import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { createGlowMaterial } from '../world/materials.js';
import { fitShadowToBounds } from './shadows.js';
import { SkyDome } from './skyDome.js';

function directionFrom({ azimuth, elevation }) {
   return new THREE.Vector3(
      Math.cos(elevation) * Math.sin(azimuth),
      Math.sin(elevation),
      Math.cos(elevation) * Math.cos(azimuth),
   );
}

function smoothstep(t) {
   return t * t * (3 - 2 * t);
}

export class DayNightSystem {
   #direction = new THREE.Vector3();
   #presets;

   constructor({ scene, shadowBounds }) {
      this.scene = scene;
      this.shadowBounds = shadowBounds;
      this.center = shadowBounds.getCenter(new THREE.Vector3());

      const { day, night } = CONFIG.lighting;
      this.#presets = [day, night].map((p) => ({
         ...p,
         direction: directionFrom(p),
         sunColor: new THREE.Color(p.sunColor),
         fillColor: new THREE.Color(p.fillColor),
         skyColor: new THREE.Color(p.skyColor),
         groundColor: new THREE.Color(p.groundColor),
         background: new THREE.Color(p.background),
      }));

      this.main = new THREE.DirectionalLight();
      this.main.castShadow = true;
      const { mapSize, bias, normalBias, radius } = CONFIG.lighting.shadow;
      this.main.shadow.mapSize.set(mapSize, mapSize);
      this.main.shadow.bias = bias;
      this.main.shadow.normalBias = normalBias;
      this.main.shadow.radius = radius;
      this.main.target.position.copy(this.center);
      scene.add(this.main, this.main.target);

      this.fill = new THREE.DirectionalLight();
      this.fill.target.position.copy(this.center);
      scene.add(this.fill, this.fill.target);
      this.ambient = new THREE.HemisphereLight();
      scene.add(this.ambient);

      scene.background = new THREE.Color();
      scene.fog = new THREE.Fog(0xffffff, 1, 2);

      this.discs = this.#presets.map((p) => {
         const material = createGlowMaterial(p.discColor, p.discColor, 1);
         material.fog = false;
         const disc = new THREE.Mesh(new THREE.SphereGeometry(p.discRadius, 24, 16), material);
         scene.add(disc);
         return disc;
      });

      this.target = 0;
      this.progress = 0;
      this.nightFactor = 0;
      this.#apply(0);
   }

   attachSky(shaders, far) {
      if (!shaders.vertex || !shaders.day || !shaders.night) return;
      const [day, night] = this.#presets;
      this.sky = new SkyDome({
         scene: this.scene,
         shaders,
         far,
         sunDir: day.direction,
         moonDir: night.direction,
         dayHorizon: day.background,
         nightHorizon: night.background,
      });
      this.sky.update(0, this.nightFactor);
      for (const disc of this.discs) this.scene.remove(disc);
      this.discs = [];
   }

   get isNight() {
      return this.target === 1;
   }

   get label() {
      return CONFIG.lighting[this.isNight ? 'night' : 'day'].label;
   }

   attachWater(water) {
      this.water = water;
      this.#apply(this.nightFactor ?? 0);
   }

   reset() {
      this.target = 0;
      this.progress = 0;
      this.#apply(0);
      this.sky?.update(0, 0);
   }

   toggle() {
      this.target = this.target === 1 ? 0 : 1;
   }

   update(dt) {
      this.sky?.update(dt, this.nightFactor);
      if (this.progress === this.target) return;
      const step = dt / CONFIG.lighting.transitionTime;
      this.progress = this.target > this.progress
         ? Math.min(this.target, this.progress + step)
         : Math.max(this.target, this.progress - step);
      this.#apply(smoothstep(this.progress));
   }

   #apply(k) {
      const [day, night] = this.#presets;
      this.nightFactor = k;
      const mix = (a, b) => a + (b - a) * k;

      this.#direction.copy(day.direction).lerp(night.direction, k).normalize();
      const { distance } = CONFIG.lighting;
      this.main.position.copy(this.center).addScaledVector(this.#direction, distance);
      this.fill.position.copy(this.center).addScaledVector(this.#direction, -distance);
      fitShadowToBounds(this.main, this.shadowBounds);

      this.main.color.copy(day.sunColor).lerp(night.sunColor, k);
      if (this.water) {
         const { uniforms } = this.water.material;
         uniforms.sunDirection.value.copy(this.#direction);
         uniforms.sunColor.value.copy(this.main.color).multiplyScalar(mix(1, CONFIG.water.moonColorScale));
      }
      this.main.intensity = mix(day.sunIntensity, night.sunIntensity);
      this.fill.color.copy(day.fillColor).lerp(night.fillColor, k);
      this.fill.intensity = mix(day.fillIntensity, night.fillIntensity);
      this.ambient.color.copy(day.skyColor).lerp(night.skyColor, k);
      this.ambient.groundColor.copy(day.groundColor).lerp(night.groundColor, k);
      this.ambient.intensity = mix(day.hemiIntensity, night.hemiIntensity);

      this.scene.background.copy(day.background).lerp(night.background, k);
      this.scene.fog.color.copy(this.scene.background);
      this.scene.fog.near = mix(day.fogNear, night.fogNear);
      this.scene.fog.far = mix(day.fogFar, night.fogFar);

      const { discDistance } = CONFIG.lighting;
      this.discs.forEach((disc, i) => {
         disc.position.copy(this.center).addScaledVector(this.#presets[i].direction, discDistance);
         disc.visible = i === 0 ? k < 0.5 : k >= 0.5;
      });
   }
}
