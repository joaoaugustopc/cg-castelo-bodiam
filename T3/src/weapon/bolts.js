import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { createBolt } from './boltModel.js';

const _ray = new THREE.Ray();
const _box = new THREE.Box3();
const _aim = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _step = new THREE.Vector3();
const _forward = new THREE.Vector3(0, 0, -1);
const State = { FLYING: 'flying', STUCK: 'stuck' };

export class BoltSystem {
   constructor({ scene, world, weapon, doors = [] }) {
      this.scene = scene;
      this.world = world;
      this.weapon = weapon;
      this.doors = doors;
      this.targets = [];

      this.loadedBolt = createBolt();
      this.loadedBolt.position.set(0, CONFIG.bolt.shaftRadius, -CONFIG.bolt.length);
      this.loadedBolt.traverse((o) => { o.castShadow = false; });
      weapon.boltSocket.add(this.loadedBolt);

      this.pool = [];
      this.active = [];
      for (let i = 0; i < CONFIG.bolt.poolSize; i++) {
         this.pool.push({ mesh: createBolt(), velocity: new THREE.Vector3(), traveled: 0, life: 0, state: State.FLYING });
      }
   }

   get activeCount() {
      return this.active.length;
   }

   addTarget(target) {
      this.targets.push(target);
   }

   fire(camera) {
      if (!this.weapon.loaded || this.pool.length === 0) return false;
      const { speed, maxDistance } = CONFIG.bolt;

      camera.updateMatrixWorld(true);
      _ray.origin.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(_ray.direction);
      const hit = this.#nearestHit(_ray, maxDistance);
      _aim.copy(_ray.origin).addScaledVector(_ray.direction, hit ? hit.distance : maxDistance);

      const entry = this.pool.pop();
      this.loadedBolt.getWorldPosition(entry.mesh.position);
      const tipAhead = _dir.copy(entry.mesh.position).sub(_ray.origin).dot(_ray.direction);
      if (hit && hit.distance < tipAhead + CONFIG.bolt.pointBlankMargin) entry.mesh.position.copy(_ray.origin);
      _dir.copy(_aim).sub(entry.mesh.position).normalize();
      entry.velocity.copy(_dir).multiplyScalar(speed);
      entry.mesh.quaternion.setFromUnitVectors(_forward, _dir);
      entry.traveled = 0;
      entry.life = 0;
      entry.state = State.FLYING;
      this.scene.add(entry.mesh);
      this.active.push(entry);

      this.weapon.fire();
      this.loadedBolt.visible = false;
      return true;
   }

   update(dt) {
      this.loadedBolt.visible = this.weapon.loaded;
      const { gravity, maxDistance, maxLifetime, stickTime, penetration } = CONFIG.bolt;

      for (let i = this.active.length - 1; i >= 0; i--) {
         const bolt = this.active[i];
         bolt.life += dt;

         if (bolt.state === State.STUCK) {
            if (bolt.life >= stickTime) this.#recycle(i);
            continue;
         }

         bolt.velocity.y -= gravity * dt;
         _step.copy(bolt.velocity).multiplyScalar(dt);
         const stepLength = _step.length();
         _ray.origin.copy(bolt.mesh.position);
         _ray.direction.copy(_step).divideScalar(stepLength);

         const hit = this.#nearestHit(_ray, stepLength);
         if (hit) {
            if (hit.onHit) {
               hit.onHit(_ray.at(hit.distance, _aim));
               this.#recycle(i);
            } else {
               bolt.mesh.position.addScaledVector(_ray.direction, hit.distance + penetration);
               bolt.state = State.STUCK;
               bolt.life = 0;
            }
            continue;
         }

         bolt.mesh.position.add(_step);
         bolt.mesh.quaternion.setFromUnitVectors(_forward, _ray.direction);
         bolt.traveled += stepLength;
         if (bolt.traveled >= maxDistance || bolt.life >= maxLifetime) this.#recycle(i);
      }
   }

   #nearestHit(ray, far) {
      let best = null;
      const worldHit = this.world.rayIntersect(ray);
      if (worldHit && worldHit.distance <= far) best = { distance: worldHit.distance };

      for (const door of this.doors) {
         const box = door.getBlockingBox(_box);
         if (!box) continue;
         const distance = this.world.rayBoxIntersect(ray, box);
         if (distance !== false && distance <= far && (!best || distance < best.distance)) {
            best = { distance, onHit: () => {} };
         }
      }

      for (const target of this.targets) {
         const hit = target.intersectRay(ray, far);
         if (hit && (!best || hit.distance < best.distance)) best = hit;
      }
      return best;
   }

   reset() {
      for (let i = this.active.length - 1; i >= 0; i--) this.#recycle(i);
      this.loadedBolt.visible = true;
   }

   #recycle(activeIndex) {
      const entry = this.active[activeIndex];
      this.active.splice(activeIndex, 1);
      entry.mesh.removeFromParent();
      this.pool.push(entry);
   }
}
