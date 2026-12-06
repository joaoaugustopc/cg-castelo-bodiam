import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { events } from '../core/events.js';
import { segmentHitsCapsule } from '../collision/segmentCapsule.js';
import { createDroplet, createProjectile } from './projectileModels.js';

const _ray = new THREE.Ray();
const _box = new THREE.Box3();
const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _step = new THREE.Vector3();
const _point = new THREE.Vector3();

export class EnemyProjectileSystem {
   constructor({ scene, world, blockers }) {
      this.world = world;
      this.blockers = blockers;
      const { poolSize, splashPool, splashCount, splashSize } = CONFIG.enemies.projectiles;

      this.pools = {};
      this.active = [];
      for (const kind of Object.keys(CONFIG.enemies.kinds)) {
         this.pools[kind] = [];
         for (let i = 0; i < poolSize / 2; i++) {
            const mesh = createProjectile(kind);
            mesh.visible = false;
            scene.add(mesh);
            this.pools[kind].push({ kind, mesh, velocity: new THREE.Vector3(), gravity: 0, radius: 0, life: 0 });
         }
      }

      const dropletGeometry = new THREE.IcosahedronGeometry(splashSize, 0);
      this.splashes = [];
      this.freeSplashes = {};
      for (const kind of Object.keys(CONFIG.enemies.kinds)) {
         this.freeSplashes[kind] = [];
         for (let i = 0; i < splashPool / 2; i++) {
            const drops = [];
            for (let d = 0; d < splashCount; d++) {
               const mesh = createDroplet(kind, dropletGeometry);
               mesh.visible = false;
               scene.add(mesh);
               drops.push({ mesh, velocity: new THREE.Vector3() });
            }
            this.freeSplashes[kind].push({ kind, drops, life: 0 });
         }
      }
   }

   get activeCount() {
      return this.active.length;
   }

   spawn(kind, origin, velocity) {
      const entry = this.pools[kind].pop();
      if (!entry) return false;
      const p = CONFIG.enemies.kinds[kind].projectile;
      entry.mesh.position.copy(origin);
      entry.mesh.visible = true;
      entry.velocity.copy(velocity);
      entry.gravity = p.gravity;
      entry.radius = p.radius;
      entry.life = 0;
      this.active.push(entry);
      events.emit('enemy:shoot', { kind, position: origin });
      return true;
   }

   update(dt, { capsule, onPlayerHit }) {
      this.#updateSplashes(dt);
      if (dt === 0) return;
      const { maxLifetime } = CONFIG.enemies.projectiles;

      for (let i = this.active.length - 1; i >= 0; i--) {
         const entry = this.active[i];
         entry.life += dt;
         entry.mesh.userData.animate(entry.life);
         if (entry.life >= maxLifetime) {
            this.#recycle(i);
            continue;
         }

         entry.velocity.y -= entry.gravity * dt;
         _from.copy(entry.mesh.position);
         _step.copy(entry.velocity).multiplyScalar(dt);
         _to.copy(_from).add(_step);
         const length = _step.length();

         let wallAt = Infinity;
         _ray.origin.copy(_from);
         _ray.direction.copy(_step).divideScalar(length);
         const worldHit = this.world.rayIntersect(_ray);
         if (worldHit && worldHit.distance <= length) wallAt = worldHit.distance;
         for (const blocker of this.blockers) {
            const box = blocker.getBlockingBox(_box);
            if (!box) continue;
            const distance = this.world.rayBoxIntersect(_ray, box);
            if (distance !== false && distance < wallAt && distance <= length) wallAt = distance;
         }

         const s = capsule ? segmentHitsCapsule(_from, _to, entry.radius, capsule) : -1;
         if (s >= 0 && s * length <= wallAt) {
            _point.copy(_from).addScaledVector(_step, s);
            onPlayerHit?.(_point, entry.kind);
            this.#impact(i, _point, 'player');
            continue;
         }
         if (wallAt < Infinity) {
            _point.copy(_from).addScaledVector(_ray.direction, wallAt);
            this.#impact(i, _point, 'world');
            continue;
         }
         entry.mesh.position.copy(_to);
      }
   }

   dissolve() {
      for (let i = this.active.length - 1; i >= 0; i--) {
         this.#impact(i, this.active[i].mesh.position, 'dissolve');
      }
   }

   clear() {
      for (let i = this.active.length - 1; i >= 0; i--) this.#recycle(i);
      for (const splash of this.splashes) this.#hideSplash(splash);
      this.splashes.length = 0;
   }

   #impact(index, position, target) {
      const { kind } = this.active[index];
      events.emit('enemyProjectile:impact', { kind, position: position.clone(), target });
      if (target !== 'player') this.#splash(kind, position);
      this.#recycle(index);
   }

   #recycle(index) {
      const entry = this.active[index];
      this.active.splice(index, 1);
      entry.mesh.visible = false;
      this.pools[entry.kind].push(entry);
   }

   #splash(kind, position) {
      const splash = this.freeSplashes[kind].pop();
      if (!splash) return;
      const { splashSpeed } = CONFIG.enemies.projectiles;
      const n = splash.drops.length;
      splash.drops.forEach(({ mesh, velocity }, i) => {
         const angle = (i / n) * Math.PI * 2 + Math.random() * 0.6;
         const up = 0.4 + Math.random() * 0.6;
         velocity.set(Math.cos(angle), up, Math.sin(angle)).normalize().multiplyScalar(splashSpeed * (0.6 + Math.random() * 0.6));
         mesh.position.copy(position);
         mesh.scale.setScalar(1);
         mesh.visible = true;
      });
      splash.life = 0;
      this.splashes.push(splash);
   }

   #updateSplashes(dt) {
      const { splashTime, splashGravity } = CONFIG.enemies.projectiles;
      for (let i = this.splashes.length - 1; i >= 0; i--) {
         const splash = this.splashes[i];
         splash.life += dt;
         const k = splash.life / splashTime;
         if (k >= 1) {
            this.#hideSplash(splash);
            this.splashes.splice(i, 1);
            continue;
         }
         for (const { mesh, velocity } of splash.drops) {
            velocity.y -= splashGravity * dt;
            mesh.position.addScaledVector(velocity, dt);
            mesh.scale.setScalar(1 - k);
         }
      }
   }

   #hideSplash(splash) {
      for (const { mesh } of splash.drops) mesh.visible = false;
      this.freeSplashes[splash.kind].push(splash);
   }
}
