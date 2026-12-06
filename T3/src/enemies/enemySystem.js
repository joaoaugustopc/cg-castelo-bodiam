import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { Enemy } from './enemy.js';
import { EnemyProjectileSystem } from './enemyProjectiles.js';

const _ray = new THREE.Ray();
const _box = new THREE.Box3();

export class EnemySystem {
   constructor({ scene, dayNight, world, blockers = [] }) {
      this.dayNight = dayNight;
      this.world = world;
      this.blockers = blockers;
      this.projectiles = new EnemyProjectileSystem({ scene, world, blockers });
      this.wasVisible = false;
      this.target = {
         eye: new THREE.Vector3(),
         lineOfSight: (from, to) => this.lineOfSight(from, to),
         fire: (kind, origin, velocity) => this.projectiles.spawn(kind, origin, velocity),
      };
      this.enemies = CONFIG.enemies.spawns.map((spawn, index) => new Enemy({ ...spawn, index }));
      for (const enemy of this.enemies) scene.add(enemy.root, enemy.healthBar.group);
   }

   attachModels(gltfs) {
      for (const enemy of this.enemies) {
         const gltf = gltfs[enemy.kind];
         if (gltf) enemy.attachModel({ scene: gltf.scene, clips: gltf.animations });
      }
   }

   get nightVisibility() {
      const { appearFrom, appearTo } = CONFIG.enemies;
      const t = (this.dayNight.nightFactor - appearFrom) / (appearTo - appearFrom);
      return Math.min(1, Math.max(0, t));
   }

   reset() {
      for (const enemy of this.enemies) enemy.reset();
      this.projectiles.clear();
      this.wasVisible = false;
   }

   lineOfSight(from, to) {
      const distance = from.distanceTo(to);
      if (distance < 1e-3) return true;
      for (const [a, b] of [[from, to], [to, from]]) {
         _ray.origin.copy(a);
         _ray.direction.copy(b).sub(a).divideScalar(distance);
         const hit = this.world.rayIntersect(_ray);
         if (hit && hit.distance < distance) return false;
      }
      _ray.origin.copy(from);
      _ray.direction.copy(to).sub(from).divideScalar(distance);
      for (const blocker of this.blockers) {
         const box = blocker.getBlockingBox(_box);
         if (!box) continue;
         const hit = this.world.rayBoxIntersect(_ray, box);
         if (hit !== false && hit < distance) return false;
      }
      return true;
   }

   update(dt, camera, player = null) {
      const night = this.nightVisibility;
      if (player) this.target.eye.copy(player.eye);
      for (const enemy of this.enemies) enemy.update(dt, night, camera, player ? this.target : null);
      const visible = night >= CONFIG.enemies.minTargetVisibility;
      if (this.wasVisible && !visible) this.projectiles.dissolve();
      this.wasVisible = visible;
      this.projectiles.update(dt, { capsule: player?.capsule ?? null, onPlayerHit: player?.onPlayerHit });
   }
}
