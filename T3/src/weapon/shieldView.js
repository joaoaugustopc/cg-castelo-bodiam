import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { setDefaultMaterial } from '../../../libs/util/util.js';
import { applyBoxUV, scaleUV } from '../world/uvProjection.js';

const _hidden = new THREE.Vector3();
const _guard = new THREE.Vector3();
const _hiddenRot = new THREE.Euler();
const _guardRot = new THREE.Euler();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();

export class ShieldView {
   constructor({ camera, materials = {} }) {
      const cfg = CONFIG.shield;
      this.materials = {
         planks: materials.planks ?? setDefaultMaterial(cfg.color.planks),
         iron: materials.iron ?? setDefaultMaterial(cfg.color.iron),
         leather: materials.leather ?? setDefaultMaterial(cfg.color.leather),
      };
      this.group = new THREE.Group();
      this.model = this.#build();
      this.group.add(this.model);
      this.group.visible = false;
      this.group.traverse((o) => {
         o.castShadow = false;
         o.receiveShadow = false;
      });
      camera.add(this.group);
      this.setPose(0);
   }

   #build() {
      const { radius, thickness, segments, rimTube, boss, grip, strap, rivets } = CONFIG.shield;
      const { planks, iron, leather } = this.materials;
      const model = new THREE.Group();
      const plankTile = CONFIG.textures.shieldPlanks.tile;
      const { ironTile } = CONFIG.textures.weapon;
      const leatherTile = CONFIG.textures.leather.tile;

      const discGeometry = scaleUV(new THREE.CylinderGeometry(radius, radius, thickness, segments), (2 * radius) / plankTile, (2 * radius) / plankTile);
      const disc = new THREE.Mesh(discGeometry, planks);
      disc.rotation.x = Math.PI / 2;
      model.add(disc);

      const rimGeometry = scaleUV(new THREE.TorusGeometry(radius, rimTube, 8, segments), (2 * Math.PI * radius) / ironTile, (2 * Math.PI * rimTube) / ironTile);
      const rim = new THREE.Mesh(rimGeometry, iron);
      model.add(rim);

      const bossGeometry = scaleUV(new THREE.SphereGeometry(boss.radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), (2 * Math.PI * boss.radius) / ironTile, (Math.PI * boss.radius) / ironTile);
      const bossMesh = new THREE.Mesh(bossGeometry, iron);
      bossMesh.rotation.x = -Math.PI / 2;
      bossMesh.position.z = -thickness / 2;
      bossMesh.scale.y = boss.height / boss.radius;
      model.add(bossMesh);

      for (const y of [strap.offset, -strap.offset]) {
         const band = new THREE.Mesh(applyBoxUV(new THREE.BoxGeometry(strap.length, strap.width, strap.height), leatherTile), leather);
         band.position.set(0, y, thickness / 2 + strap.height / 2);
         model.add(band);
      }
      const handle = new THREE.Mesh(applyBoxUV(new THREE.BoxGeometry(grip.width, grip.length, grip.height), leatherTile), leather);
      handle.position.z = thickness / 2 + grip.height / 2 + strap.height;
      model.add(handle);

      const rivetGeometry = new THREE.SphereGeometry(rivets.radius, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      rivetGeometry.rotateX(Math.PI / 2);
      for (let i = 0; i < rivets.count; i++) {
         const angle = ((i + 0.5) / rivets.count) * Math.PI * 2;
         const rivet = new THREE.Mesh(rivetGeometry, iron);
         rivet.position.set(Math.cos(angle) * radius * rivets.ring, Math.sin(angle) * radius * rivets.ring, thickness / 2);
         model.add(rivet);
      }
      return model;
   }

   setPose(t) {
      const { hidden, guard } = CONFIG.shield;
      this.group.visible = t > 0 && this.enabled !== false;
      this.group.position.lerpVectors(_hidden.fromArray(hidden.position), _guard.fromArray(guard.position), t);
      _qa.setFromEuler(_hiddenRot.fromArray(hidden.rotation));
      _qb.setFromEuler(_guardRot.fromArray(guard.rotation));
      this.group.quaternion.slerpQuaternions(_qa, _qb, t);
   }

   setVisible(visible) {
      this.enabled = visible;
      if (!visible) this.group.visible = false;
   }
}
