import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { createGlowMaterial } from '../world/materials.js';
import { damp } from '../collision/shapes.js';

const _empty = new THREE.Color();
const _full = new THREE.Color();

export class HealthBar {
   constructor() {
      const { width, height, border, emptyColor, fullColor, backColor } = CONFIG.enemies.healthBar;
      _empty.set(emptyColor);
      _full.set(fullColor);

      this.group = new THREE.Group();
      this.back = new THREE.Mesh(new THREE.PlaneGeometry(width + border * 2, height + border * 2), createGlowMaterial(backColor, backColor, 1));
      const fillGeometry = new THREE.PlaneGeometry(width, height);
      fillGeometry.translate(width / 2, 0, 0);
      this.fill = new THREE.Mesh(fillGeometry, createGlowMaterial(fullColor, fullColor, 1));
      this.fill.position.set(-width / 2, 0, 0.002);
      this.group.add(this.back, this.fill);
      for (const mesh of [this.back, this.fill]) {
         mesh.material.transparent = true;
         mesh.castShadow = false;
         mesh.receiveShadow = false;
      }
      this.shown = 1;
      this.group.visible = false;
   }

   update(dt, { fraction, opacity, position, camera }) {
      this.group.visible = opacity > 0;
      if (!this.group.visible) return;
      this.shown = damp(this.shown, fraction, CONFIG.enemies.healthBar.smoothTime, dt);
      this.fill.scale.x = Math.max(this.shown, 1e-3);
      this.fill.material.color.copy(_empty).lerp(_full, this.shown);
      this.fill.material.emissive.copy(this.fill.material.color);
      this.back.material.opacity = opacity;
      this.fill.material.opacity = opacity;
      this.group.position.copy(position);
      this.group.quaternion.copy(camera.quaternion);
   }
}
