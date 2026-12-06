import { CONFIG } from '../core/config.js';

export function easeInOut(t) {
   return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class Loadout {
   #raise = 0;
   #held = false;

   constructor({ weapon, shield }) {
      this.weapon = weapon;
      this.shield = shield;
   }

   get raise() {
      return this.#raise;
   }

   get canFire() {
      return this.#raise === 0;
   }

   get isShieldActive() {
      return this.#held && this.#raise >= CONFIG.shield.activeThreshold;
   }

   update(dt, held) {
      this.#held = held;
      const step = dt / CONFIG.shield.switchTime;
      this.#raise = held ? Math.min(1, this.#raise + step) : Math.max(0, this.#raise - step);
      this.weapon.lowerAmount = easeInOut(Math.min(1, this.#raise / 0.5));
      this.shield.setPose(easeInOut(Math.max(0, (this.#raise - 0.5) / 0.5)));
   }

   reset() {
      this.#raise = 0;
      this.#held = false;
      this.update(0, false);
   }
}
