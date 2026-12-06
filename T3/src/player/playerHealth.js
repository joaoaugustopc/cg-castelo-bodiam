import { CONFIG } from '../core/config.js';
import { events } from '../core/events.js';

export class PlayerHealth {
   constructor() {
      this.max = CONFIG.player.health.max;
      this.value = this.max;
      this.invincible = false;
      this.saved = this.max;
   }

   toggleInvincible() {
      this.invincible = !this.invincible;
      if (this.invincible) this.saved = this.value;
      else this.value = this.saved;
      return this.invincible;
   }

   get displayFraction() {
      return this.invincible ? 1 : this.fraction;
   }

   get fraction() {
      return this.value / this.max;
   }

   get isDead() {
      return this.value <= 0;
   }

   hit({ shielded, kind, position }) {
      if (this.isDead) return;
      const { hitFraction, shieldedFraction } = CONFIG.player.health;
      const damage = this.invincible ? 0 : this.max * (shielded ? shieldedFraction : hitFraction);
      this.value = Math.max(0, Math.round((this.value - damage) * 100) / 100);
      events.emit('player:hit', { shielded, kind, position, damage, invincible: this.invincible, fraction: this.fraction });
      if (this.isDead) events.emit('player:died');
   }

   reset() {
      this.value = this.max;
      this.saved = this.max;
      this.invincible = false;
   }
}
