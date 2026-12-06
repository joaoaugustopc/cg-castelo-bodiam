import * as THREE from 'three';
import Fire from '../../../assets/shaders/fire/fire.js';
import { CONFIG } from '../core/config.js';
import { MATERIALS, lambertize } from './materials.js';
import { createRandom } from './random.js';
import { applyBoxUV } from './uvProjection.js';

const _up = new THREE.Vector3(0, 1, 0);

export class TorchSystem {
   constructor({ scene, anchors }) {
      const { light, seed } = CONFIG.torches;
      const random = createRandom(seed);
      this.scene = scene;
      this.elapsed = 0;
      this.clock = { update: () => {}, getElapsed: () => this.elapsed };
      this.torches = anchors.map((anchor) => {
         const group = new THREE.Group();
         group.position.copy(anchor.position);
         group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), anchor.facing.clone().setY(0).normalize());
         const holder = new THREE.Group();
         holder.rotation.x = anchor.kind === 'pedestal' ? 0 : CONFIG.torches.model.tilt;
         if (anchor.kind !== 'pedestal') this.#bracket(group);
         else this.#post(group, anchor.postHeight);
         holder.position.z = anchor.kind === 'pedestal' ? 0 : CONFIG.torches.bracket.length;
         group.add(holder);
         const pointLight = new THREE.PointLight(light.color, 0, light.distance, light.decay);
         pointLight.castShadow = false;
         group.add(pointLight);
         scene.add(group);
         return { anchor, group, holder, light: pointLight, phase: random() * Math.PI * 2, fire: null, flameBase: new THREE.Vector3() };
      });
      for (const torch of this.torches) torch.light.position.set(0, CONFIG.torches.model.height, CONFIG.torches.bracket.length);
      this.random = random;
   }

   get lightCount() {
      return this.torches.length;
   }

   #post(group, height) {
      const { radius } = CONFIG.torches.post;
      const tile = MATERIALS.iron.userData.tile ?? 1;
      const post = new THREE.Mesh(applyBoxUV(new THREE.CylinderGeometry(radius, radius * 1.4, height, 8), tile), MATERIALS.iron);
      post.position.y = -height / 2;
      post.castShadow = true;
      group.add(post);
   }

   #bracket(group) {
      const { length, size, ringRadius } = CONFIG.torches.bracket;
      const tile = MATERIALS.iron.userData.tile ?? 1;
      const arm = new THREE.Mesh(applyBoxUV(new THREE.BoxGeometry(size, size, length), tile), MATERIALS.iron);
      arm.position.set(0, 0, length / 2);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, size / 3, 6, 12), MATERIALS.iron);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0, length);
      const plate = new THREE.Mesh(applyBoxUV(new THREE.BoxGeometry(size * 3, size * 4, size / 2), tile), MATERIALS.iron);
      plate.position.z = size / 4;
      for (const mesh of [arm, ring, plate]) {
         mesh.castShadow = true;
         group.add(mesh);
      }
   }

   attachModel(gltf) {
      if (!gltf) return;
      const source = gltf.scene.clone(true);
      let flame = null;
      source.traverse((o) => {
         if (o.isMesh && /fire|flame/i.test(o.material?.name ?? '')) flame = o;
      });
      source.updateMatrixWorld(true);
      const modelBox = new THREE.Box3().setFromObject(source);
      const scale = CONFIG.torches.model.height / (modelBox.max.y - modelBox.min.y);
      const center = modelBox.getCenter(new THREE.Vector3());
      const flameBase = new THREE.Vector3(0, CONFIG.torches.model.height, 0);
      if (flame) {
         const flameBox = new THREE.Box3().setFromObject(flame);
         flameBase.set(
            ((flameBox.min.x + flameBox.max.x) / 2 - center.x) * scale,
            (flameBox.min.y - modelBox.min.y) * scale,
            ((flameBox.min.z + flameBox.max.z) / 2 - center.z) * scale,
         );
         flame.visible = false;
      }
      lambertize(source);
      source.position.set(-center.x * scale, -modelBox.min.y * scale, -center.z * scale);
      source.scale.multiplyScalar(scale);
      source.traverse((o) => {
         if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
         }
      });
      for (const torch of this.torches) {
         torch.holder.add(source.clone(true));
         torch.flameBase.copy(flameBase);
         this.#placeLight(torch);
      }
   }

   #placeLight(torch) {
      torch.holder.updateMatrix();
      const { size } = CONFIG.torches.fire;
      const point = torch.flameBase.clone().add(new THREE.Vector3(0, size[1] * CONFIG.torches.light.lift, 0));
      torch.light.position.copy(point.applyMatrix4(torch.holder.matrix));
   }

   attachFire({ texture, vertexShader, fragmentShader }) {
      if (!vertexShader || !fragmentShader) return;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
      const { size, fileScale, magnitude, lacunarity, gain, color } = CONFIG.torches.fire;
      for (const torch of this.torches) {
         const fire = new Fire(texture, vertexShader, fragmentShader);
         fire.material.userData.shader = 'fire';
         fire.material.name = 'fire';
         const { uniforms } = fire.material;
         uniforms.magnitude.value = magnitude;
         uniforms.lacunarity.value = lacunarity;
         uniforms.gain.value = gain;
         uniforms.color.value.set(color);
         uniforms.seed.value = this.random() * 19.19;
         fire.scale.set(...size);
         fire.setFileScale(new THREE.Vector3(...fileScale));
         fire.position.copy(torch.flameBase).add(_up.clone().multiplyScalar(size[1] / 2));
         fire.rotation.x = -torch.holder.rotation.x;
         fire.renderOrder = 1;
         torch.holder.add(fire);
         torch.fire = fire;
      }
   }

   update(dt, nightFactor) {
      this.elapsed += dt;
      const { intensity, dayFactor, flicker } = CONFIG.torches.light;
      const level = intensity * (dayFactor + (1 - dayFactor) * nightFactor);
      const t = this.elapsed;
      for (const torch of this.torches) {
         const phase = torch.phase;
         torch.light.intensity = level * (1 + flicker.a * Math.sin(7.3 * t + phase) + flicker.b * Math.sin(13.1 * t + 2 * phase));
         torch.fire?.update(this.clock);
      }
   }
}
