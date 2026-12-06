import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { events } from '../core/events.js';

function easeInOutCubic(t) {
   return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

const _from = new THREE.Vector3();

export class PedestalSystem {
   constructor({ site, origin, keys }) {
      this.site = site;
      this.origin = origin.clone();
      this.keys = keys;
      this.slots = site.pedestals.map((p) => ({
         index: p.index,
         emblem: p.emblem,
         warned: false,
         top: p.top.clone().add(this.origin),
         light: p.light,
         key: null,
         flight: 0,
         from: new THREE.Vector3(),
         phase: 0,
      }));
      this.opening = 0;
      this.isOpen = false;

      const { radius } = CONFIG.portal.well;
      const { height } = CONFIG.portal.dais;
      const floor = CONFIG.portal.well.floor;
      this.hatchBox = new THREE.Box3(
         new THREE.Vector3(this.origin.x - radius, this.origin.y + floor, this.origin.z - radius),
         new THREE.Vector3(this.origin.x + radius, this.origin.y + height, this.origin.z + radius),
      );
   }

   getBlockingBox(target = new THREE.Box3()) {
      return this.opening < 0.5 ? target.copy(this.hatchBox) : null;
   }

   update(dt, eye) {
      const { placeRadius, flightTime, spinSpeed, bobAmplitude, bobSpeed } = CONFIG.portal.placing;
      const { intensity } = CONFIG.portal.pedestalLight;

      const { wrongKeyRadius, emblemGlow } = CONFIG.portal.pedestal;
      for (const slot of this.slots) {
         const distance = slot.key ? Infinity : Math.hypot(eye.x - slot.top.x, eye.z - slot.top.z);
         if (distance > wrongKeyRadius) slot.warned = false;
         if (!slot.key && this.keys.carriedCount > 0 && !this.keys.hasCarried(slot.index) && distance < wrongKeyRadius && !slot.warned) {
            slot.warned = true;
            events.emit('key:wrongPedestal', { index: this.keys.carriedIndices()[0], pedestal: slot.index });
         }
         if (!slot.key && this.keys.hasCarried(slot.index)) {
            if (distance < placeRadius) {
               slot.key = this.keys.takeCarried(slot.index);
               slot.light.color.copy(slot.key.mesh.material.color);
               slot.from.copy(eye).setY(eye.y - CONFIG.portal.placing.handDrop);
               slot.flight = 0;
            }
         }
         if (!slot.key) continue;

         const landed = slot.flight === 1;
         slot.flight = Math.min(1, slot.flight + dt / flightTime);
         if (!landed && slot.flight === 1) events.emit('key:placed', { index: slot.key.index, position: slot.top });
         slot.phase += dt;
         const t = easeInOutCubic(slot.flight);
         _from.copy(slot.from).lerp(slot.top, t);
         _from.y += Math.sin(Math.PI * t) * CONFIG.portal.placing.arc + (slot.flight === 1 ? bobAmplitude * Math.sin(slot.phase * bobSpeed) : 0);
         slot.key.mesh.position.copy(_from);
         slot.key.mesh.rotation.y += spinSpeed * dt;
         slot.light.intensity = intensity * t;
         slot.emblem.emissiveIntensity = emblemGlow.idle + (emblemGlow.placed - emblemGlow.idle) * t;
      }

      if (!this.isOpen && this.slots.every((s) => s.key && s.flight === 1)) {
         this.isOpen = true;
         events.emit('portal:open', { position: this.origin });
      }
      if (this.closing) this.opening = Math.max(0, this.opening - dt / CONFIG.portal.victory.closeTime);
      else if (this.isOpen && this.opening < 1) this.opening = Math.min(1, this.opening + dt / CONFIG.portal.hatch.openTime);
      this.#animateHatch(dt);
   }

   get isPortalOpen() {
      return this.isOpen && !this.closing && this.opening === 1;
   }

   isInsideWell(feet) {
      const { radius } = CONFIG.portal.well;
      const inside = Math.hypot(feet.x - this.origin.x, feet.z - this.origin.z) < radius * CONFIG.portal.victory.wellFraction;
      return inside && feet.y < this.origin.y + CONFIG.portal.dais.height;
   }

   closePortal() {
      this.closing = true;
      events.emit('portal:close', { position: this.origin });
   }

   reset() {
      for (const slot of this.slots) {
         slot.key = null;
         slot.flight = 0;
         slot.phase = 0;
         slot.light.intensity = 0;
         slot.warned = false;
         slot.emblem.emissiveIntensity = CONFIG.portal.pedestal.emblemGlow.idle;
      }
      this.isOpen = false;
      this.closing = false;
      this.opening = 0;
      this.#animateHatch(0);
   }

   #animateHatch(dt) {
      const { openAngle } = CONFIG.portal.hatch;
      const { glow, ringGlow, lightIntensity, ringSpin } = CONFIG.portal.portal;
      const t = easeInOutCubic(this.opening);
      for (const leaf of this.site.leaves) leaf.rotation.x = leaf.userData.openSign * openAngle * t;
      const light = Math.max(0, (this.opening - 0.3) / 0.7);
      const { disc, ring, light: portalLight } = this.site.portal;
      disc.material.emissiveIntensity = glow * light;
      ring.material.emissiveIntensity = ringGlow * light;
      portalLight.intensity = lightIntensity * light;
      if (this.opening > 0) {
         ring.rotation.z += ringSpin * dt;
         this.site.portal.vortex.rotation -= CONFIG.portal.portal.vortexSpin * dt;
      }
   }
}
