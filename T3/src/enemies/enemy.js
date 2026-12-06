import * as THREE from 'three';
import { clone as cloneSkinned } from '../../../build/jsm/utils/SkeletonUtils.js';
import { lambertize } from '../world/materials.js';
import { CONFIG } from '../core/config.js';
import { damp } from '../collision/shapes.js';
import { HealthBar } from './healthBar.js';
import { events } from '../core/events.js';

const _target = new THREE.Vector3();
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _sphere = new THREE.Sphere();
const _hitPoint = new THREE.Vector3();
const _barPosition = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _velocity = new THREE.Vector3();

export function wrapAngle(angle) {
   return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function turnToward(yaw, wanted, maxStep) {
   const error = wrapAngle(wanted - yaw);
   const step = Math.max(-maxStep, Math.min(maxStep, error));
   return { yaw: wrapAngle(yaw + step), error: error - step };
}

export const CombatState = { PATROL: 'patrol', ENGAGE: 'engage' };

export const EnemyState = { ALIVE: 'alive', DYING: 'dying', DEAD: 'dead' };

export class Enemy {
   constructor({ kind, route, index }) {
      this.kind = kind;
      this.index = index;
      this.cfg = CONFIG.enemies.kinds[kind];
      this.route = route.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      this.segment = 0;
      this.direction = 1;
      this.time = Math.random() * 10;
      this.yaw = 0;
      this.visibility = 0;

      this.root = new THREE.Group();
      this.root.position.copy(this.route[0]);
      this.presence = new THREE.Group();
      this.presence.visible = false;
      this.root.add(this.presence);

      const { color, distance } = this.cfg.light;
      this.light = new THREE.PointLight(color, 0, distance, CONFIG.enemies.lightDecay);
      this.light.position.y = this.cfg.hover + CONFIG.enemies.lightHeight;
      this.root.add(this.light);

      this.model = null;
      this.body = null;
      this.materials = [];
      this.mixer = null;

      this.maxHp = this.cfg.hp;
      this.hp = this.maxHp;
      this.state = EnemyState.ALIVE;
      this.deathFade = 1;
      this.flash = 0;
      this.healthBar = new HealthBar();
      this.onDeath = null;

      this.combat = CombatState.PATROL;
      this.cooldown = Math.random() * this.cfg.fireInterval;
      this.windup = 0;
      this.losTimer = 0;
      this.losClear = false;
      this.aimError = Math.PI;
   }

   get visible() {
      return this.presence.visible;
   }

   get targetable() {
      return this.state === EnemyState.ALIVE && this.model !== null && this.visibility >= CONFIG.enemies.minTargetVisibility;
   }

   get floorY() {
      return this.root.position.y;
   }

   getCenter(target = new THREE.Vector3()) {
      const bodyY = this.body ? this.body.position.y : this.cfg.hover;
      return target.copy(this.root.position).setY(this.root.position.y + bodyY + this.cfg.height / 2);
   }

   intersectRay(ray, far) {
      if (!this.targetable) return null;
      this.getCenter(_sphere.center);
      _sphere.radius = this.cfg.height * CONFIG.enemies.hitRadiusRatio;
      if (!ray.intersectSphere(_sphere, _hitPoint)) return null;
      const distance = ray.origin.distanceTo(_hitPoint);
      return distance <= far ? { distance, onHit: () => this.damage(1) } : null;
   }

   damage(amount) {
      if (this.state !== EnemyState.ALIVE) return;
      this.hp = Math.max(0, this.hp - amount);
      this.flash = 1;
      const position = this.getCenter();
      events.emit('enemy:hit', { kind: this.kind, position });
      if (this.hp === 0) {
         this.state = EnemyState.DYING;
         events.emit('enemy:die', { kind: this.kind, position });
      }
   }

   attachModel({ scene, clips }) {
      const model = cloneSkinned(scene);
      lambertize(model);
      model.traverse((child) => {
         if (!child.isMesh) return;
         child.castShadow = true;
         child.receiveShadow = true;
         for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
            material.transparent = true;
            this.materials.push(material);
         }
      });

      model.updateMatrixWorld(true);
      _box.setFromObject(model).getSize(_size);
      model.scale.setScalar(this.cfg.height / _size.y);
      this.body = new THREE.Group();
      this.body.add(model);
      this.body.position.y = this.cfg.hover;
      this.presence.add(this.body);
      this.model = model;

      this.mixer = new THREE.AnimationMixer(model);
      const clip = THREE.AnimationClip.findByName(clips, this.cfg.clip);
      if (clip) this.mixer.clipAction(clip).play();
   }

   update(dt, night, camera, target = null) {
      if (this.state === EnemyState.DYING) {
         this.deathFade = Math.max(0, this.deathFade - dt / CONFIG.enemies.deathTime);
         if (this.deathFade === 0) {
            this.state = EnemyState.DEAD;
            this.onDeath?.(this);
         }
      }
      this.visibility = night * this.deathFade;
      this.presence.visible = this.visibility > 0;
      this.light.intensity = this.cfg.light.intensity * this.visibility;
      this.healthBar.update(dt, {
         fraction: this.hp / this.maxHp,
         opacity: this.model && this.state !== EnemyState.DEAD ? this.visibility : 0,
         position: this.getCenter(_barPosition).setY(_barPosition.y + this.cfg.height / 2 + CONFIG.enemies.healthBar.lift),
         camera,
      });
      if (!this.model || !this.presence.visible) return;

      this.time += dt;
      if (this.state === EnemyState.ALIVE) {
         this.#updateCombat(dt, target);
         if (this.combat === CombatState.PATROL) this.#patrol(dt);
      }
      this.#animateBody();
      this.flash = Math.max(0, this.flash - dt / CONFIG.enemies.hitFlashTime);
      for (const material of this.materials) {
         material.opacity = this.visibility;
         material.emissive.setScalar(this.flash * CONFIG.enemies.hitFlashIntensity);
      }
      this.model.traverse((child) => { if (child.isMesh) child.castShadow = this.visibility > 0.5; });
      this.mixer.update(dt);
   }

   #patrol(dt) {
      const next = this.segment + this.direction;
      _target.copy(this.route[next]);
      const toTarget = _target.sub(this.root.position);
      const distance = toTarget.length();
      const step = this.cfg.speed * dt;

      if (distance <= step) {
         this.root.position.copy(this.route[next]);
         this.segment = next;
         if (next === this.route.length - 1 || next === 0) this.direction = -this.direction;
      } else {
         this.root.position.addScaledVector(toTarget, step / distance);
      }

      if (distance > 1e-4) {
         const wanted = Math.atan2(toTarget.x, toTarget.z);
         let delta = wanted - this.yaw;
         delta = Math.atan2(Math.sin(delta), Math.cos(delta));
         this.yaw = damp(this.yaw, this.yaw + delta, CONFIG.enemies.turnSmoothTime, dt);
         this.root.rotation.y = this.yaw;
      }
   }

   reset() {
      this.hp = this.maxHp;
      this.state = EnemyState.ALIVE;
      this.deathFade = 1;
      this.flash = 0;
      this.segment = 0;
      this.direction = 1;
      this.root.position.copy(this.route[0]);
      this.combat = CombatState.PATROL;
      this.windup = 0;
      this.losClear = false;
      this.cooldown = Math.random() * this.cfg.fireInterval;
      this.healthBar.shown = 1;
      for (const material of this.materials) material.opacity = 1;
   }

   #updateCombat(dt, target) {
      const combat = CONFIG.enemies.combat;
      const able = target !== null && this.targetable;
      const distance = able ? this.getCenter(_chest).distanceTo(target.eye) : Infinity;

      if (this.combat === CombatState.PATROL && distance < combat.alertRange) {
         this.combat = CombatState.ENGAGE;
         this.losTimer = 0;
      } else if (this.combat === CombatState.ENGAGE && distance > combat.loseRange) {
         this.combat = CombatState.PATROL;
         this.windup = 0;
         return;
      }
      if (this.combat !== CombatState.ENGAGE) return;

      const dx = target.eye.x - this.root.position.x;
      const dz = target.eye.z - this.root.position.z;
      const turned = turnToward(this.yaw, Math.atan2(dx, dz) + this.cfg.yawOffset, combat.turnSpeed * dt);
      this.yaw = turned.yaw;
      this.aimError = Math.abs(turned.error);
      this.root.rotation.y = this.yaw;

      this.losTimer -= dt;
      if (this.losTimer <= 0) {
         this.losTimer = combat.losInterval;
         this.losClear = target.lineOfSight(this.#muzzle(_muzzle), this.#chest(target.eye, _chest));
      }

      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.windup > 0) {
         this.windup -= dt;
         if (this.windup <= 0) {
            this.windup = 0;
            this.#fire(target);
         }
         return;
      }
      if (this.aimError < combat.aimTolerance && distance < combat.fireRange && this.losClear && this.cooldown === 0) {
         this.windup = combat.windup;
      }
   }

   #fire(target) {
      const p = this.cfg.projectile;
      const origin = this.#muzzle(_muzzle);
      const aim = this.#chest(target.eye, _chest);
      _velocity.copy(aim).sub(origin);
      const distance = _velocity.length();
      _velocity.multiplyScalar(p.speed / distance);
      if (p.gravity > 0) _velocity.y += p.gravity * (distance / p.speed) / 2;
      const jitter = CONFIG.enemies.combat.fireJitter;
      this.cooldown = this.cfg.fireInterval * (1 + jitter * (Math.random() * 2 - 1));
      target.fire(this.kind, origin, _velocity);
   }

   #muzzle(target) {
      const facing = this.yaw - this.cfg.yawOffset;
      this.getCenter(target);
      target.x += Math.sin(facing) * this.cfg.muzzle.forward;
      target.z += Math.cos(facing) * this.cfg.muzzle.forward;
      target.y += this.cfg.muzzle.up;
      return target;
   }

   #chest(eye, target) {
      return target.copy(eye).setY(eye.y - CONFIG.enemies.combat.chestDrop);
   }

   #animateBody() {
      const { hover, bobAmplitude = 0, bobSpeed = 0, squash = 0, squashSpeed = 0 } = this.cfg;
      this.body.position.y = hover + bobAmplitude * Math.sin(this.time * bobSpeed);
      this.body.scale.set(1, 1, 1);
      if (squash > 0) {
         const s = squash * Math.sin(this.time * squashSpeed);
         this.body.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
      }
      if (this.windup > 0) {
         const k = Math.sin(Math.PI * (1 - this.windup / CONFIG.enemies.combat.windup));
         const { windupScale } = this.cfg;
         this.body.scale.x *= 1 + windupScale[0] * k;
         this.body.scale.y *= 1 + windupScale[1] * k;
         this.body.scale.z *= 1 + windupScale[2] * k;
      }
   }
}
