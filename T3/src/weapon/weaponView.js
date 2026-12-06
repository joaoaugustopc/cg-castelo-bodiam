import * as THREE from 'three';
import { MATERIALS } from '../world/materials.js';
import { applyAxisUV, applyBoxUV, scaleUV } from '../world/uvProjection.js';
import { CONFIG } from '../core/config.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function easeInOut(t) {
   return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

export class WeaponView {
   constructor({ camera }) {
      const cfg = CONFIG.weapon;
      this.group = new THREE.Group();
      this.model = new THREE.Group();
      this.group.add(this.model);

      this.recoil = 0;
      this.reload = 1;
      this.loaded = true;

      this.#buildStock(cfg);
      this.#buildProd(cfg);
      this.#buildString(cfg);

      this.boltSocket = new THREE.Object3D();
      this.boltSocket.position.set(0, cfg.stock.height / 2 + cfg.groove.height, this.nutZ);
      this.model.add(this.boltSocket);

      const { offset, yaw, pitch } = cfg.view;
      this.group.position.set(offset.x, offset.y, offset.z);
      this.model.rotation.set(pitch, yaw, 0);

      this.group.traverse((o) => {
         if (o.isMesh) o.castShadow = false;
      });
      camera.add(this.group);
   }

   #buildStock({ stock, groove, butt, stirrup, trigger, band }) {
      const woodTile = CONFIG.textures.stock.tile;
      const { ironTile } = CONFIG.textures.weapon;
      const wood = (geometry) => applyAxisUV(geometry, woodTile);
      const metal = (geometry) => applyBoxUV(geometry, ironTile);
      const add = (geometry, material, x, y, z, rx = 0) => {
         const mesh = new THREE.Mesh(geometry, material);
         mesh.position.set(x, y, z);
         mesh.rotation.x = rx;
         this.model.add(mesh);
         return mesh;
      };

      add(wood(new THREE.BoxGeometry(stock.width, stock.height, stock.length)), MATERIALS.stock, 0, 0, -stock.length / 2);
      add(wood(new THREE.BoxGeometry(groove.width, groove.height, stock.length * groove.lengthRatio)), MATERIALS.woodDark,
         0, stock.height / 2 + groove.height / 2, -stock.length * (1 - groove.lengthRatio / 2));
      add(wood(new THREE.BoxGeometry(stock.width * butt.widthRatio, butt.height, butt.length)), MATERIALS.stock,
         0, -butt.drop, butt.length / 2 - stock.height / 2, butt.tilt);
      add(scaleUV(new THREE.TorusGeometry(stirrup.radius, stirrup.tube, 6, 16), (2 * Math.PI * stirrup.radius) / ironTile, (2 * Math.PI * stirrup.tube) / ironTile), MATERIALS.iron,
         0, -stirrup.radius * 0.6, -stock.length - stirrup.radius * 0.8);
      add(metal(new THREE.BoxGeometry(trigger.width, trigger.length, trigger.depth)), MATERIALS.iron,
         0, -stock.height / 2 - trigger.length / 2, -stock.length * trigger.at, trigger.tilt);
      for (const at of band.at) {
         add(metal(new THREE.BoxGeometry(stock.width + band.thickness * 2, stock.height + band.thickness * 2, band.length)), MATERIALS.iron,
            0, 0, -stock.length * at);
      }
   }

   #buildProd({ stock, prod }) {
      const { radius, tube, arc } = prod;
      const tile = CONFIG.textures.stock.tile;
      const geometry = scaleUV(new THREE.TorusGeometry(radius, tube, 6, 28, arc), (radius * arc) / tile, (2 * Math.PI * tube) / tile);
      geometry.rotateZ(Math.PI / 2 - arc / 2);
      geometry.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, MATERIALS.prod);
      this.prodZ = -stock.length + prod.inset;
      mesh.position.set(0, stock.height * 0.15, this.prodZ + radius);
      this.model.add(mesh);

      const tipAngle = arc / 2;
      this.tips = [-1, 1].map((side) => new THREE.Vector3(
         side * radius * Math.sin(tipAngle),
         stock.height * 0.15,
         this.prodZ + radius - radius * Math.cos(tipAngle),
      ));
      this.nutZ = -stock.length * prod.nutAt;
      const { ironTile } = CONFIG.textures.weapon;
      const nutGeometry = scaleUV(new THREE.CylinderGeometry(prod.nutRadius, prod.nutRadius, stock.width * 1.1, 10), (2 * Math.PI * prod.nutRadius) / ironTile, (stock.width * 1.1) / ironTile);
      const nut = new THREE.Mesh(nutGeometry, MATERIALS.iron);
      nut.rotation.z = Math.PI / 2;
      nut.position.set(0, stock.height / 2, this.nutZ);
      this.model.add(nut);
   }

   #buildString({ string }) {
      const tile = CONFIG.textures.rope.tile;
      const restLength = Math.abs(this.tips[0].x);
      const geometry = scaleUV(new THREE.CylinderGeometry(string.radius, string.radius, 1, 4), (2 * Math.PI * string.radius) / tile, restLength / tile);
      geometry.translate(0, 0.5, 0);
      this.stringSegments = this.tips.map(() => {
         const mesh = new THREE.Mesh(geometry, MATERIALS.string);
         this.model.add(mesh);
         return mesh;
      });
      this.drawnPoint = new THREE.Vector3(0, this.tips[0].y, this.nutZ);
      this.restPoint = new THREE.Vector3(0, this.tips[0].y, this.tips[0].z);
      this.stringPoint = this.drawnPoint.clone();
      this.#layString();
   }

   #layString() {
      this.stringSegments.forEach((segment, i) => {
         _a.copy(this.tips[i]);
         _b.copy(this.stringPoint).sub(_a);
         segment.position.copy(_a);
         segment.scale.set(1, _b.length(), 1);
         segment.quaternion.setFromUnitVectors(_up, _b.normalize());
      });
   }

   reset() {
      this.recoil = 0;
      this.reload = 1;
      this.loaded = true;
      this.lowerAmount = 0;
      this.update(0);
   }

   setVisible(visible) {
      this.group.visible = visible;
   }

   fire() {
      this.recoil = CONFIG.weapon.recoil.kick;
      this.reload = 0;
      this.loaded = false;
   }

   get reloadProgress() {
      return this.reload;
   }

   lowerAmount = 0;

   update(dt) {
      const { recoil, reloadTime, reloadDip, reloadTilt, view, lowered } = CONFIG.weapon;

      if (this.recoil > 0) {
         this.recoil *= Math.exp(-recoil.recovery * dt);
         if (this.recoil < recoil.epsilon) this.recoil = 0;
      }
      if (this.reload < 1) {
         this.reload = Math.min(1, this.reload + dt / reloadTime);
         if (this.reload === 1) this.loaded = true;
      }

      const bell = Math.sin(Math.PI * this.reload);
      this.group.position.set(view.offset.x, view.offset.y - reloadDip * bell, view.offset.z + this.recoil);
      this.group.rotation.x = -reloadTilt * bell + this.recoil * recoil.pitch;
      if (this.lowerAmount > 0) {
         const t = this.lowerAmount;
         this.group.position.x += (lowered.position[0] - view.offset.x) * t;
         this.group.position.y += (lowered.position[1] - view.offset.y) * t;
         this.group.position.z += (lowered.position[2] - view.offset.z) * t;
         this.group.rotation.x += lowered.rotation[0] * t;
      }
      const draw = this.loaded ? 1 : easeInOut(Math.max(0, this.reload * 2 - 1));
      this.stringPoint.lerpVectors(this.restPoint, this.drawnPoint, draw);
      this.#layString();
   }
}
