import { CONFIG } from '../core/config.js';

export class PlayerHealthBar {
   constructor() {
      this.root = document.getElementById('hp');
      this.fill = document.getElementById('hp-fill');
      this.trail = document.getElementById('hp-trail');
      this.vignette = document.getElementById('hit-vignette');
      this.invincibleBadge = document.getElementById('hp-invincible');
      this.trailValue = 1;
      this.trailWait = 0;
      this.shake = 0;
      this.flash = 0;
      this.flashAlpha = 0;
      this.value = 1;
      this.wasInvincible = false;
   }

   onHit({ shielded, invincible = false }) {
      const { shakeTime } = CONFIG.ui.healthBar;
      const { alpha, shieldedAlpha, invincibleFactor } = CONFIG.ui.hitVignette;
      this.shake = shakeTime;
      this.trailWait = CONFIG.ui.healthBar.trailDelay;
      this.flash = 1;
      this.flashAlpha = (shielded ? shieldedAlpha : alpha) * (invincible ? invincibleFactor : 1);
   }

   update(dt, { fraction, visible, invincible }) {
      if (!this.root) return;
      const { trailSpeed, shakeTime, shakeAmplitude } = CONFIG.ui.healthBar;
      this.root.classList.toggle('hidden', !visible);
      this.invincibleBadge?.classList.toggle('hidden', !invincible);
      this.root.classList.toggle('invincible', invincible);
      this.value = fraction;
      if (invincible !== this.wasInvincible) this.trailValue = fraction;
      this.wasInvincible = invincible;
      if (this.trailValue < fraction) this.trailValue = fraction;
      else if (this.trailWait > 0) this.trailWait -= dt;
      else this.trailValue = Math.max(fraction, this.trailValue - trailSpeed * dt);
      this.fill.style.width = `${(fraction * 100).toFixed(2)}%`;
      this.trail.style.width = `${(this.trailValue * 100).toFixed(2)}%`;
      this.fill.style.backgroundColor = invincible ? '' : `hsl(${Math.round(120 * fraction)}, 75%, 45%)`;

      this.shake = Math.max(0, this.shake - dt);
      const k = this.shake / shakeTime;
      const dx = k > 0 ? Math.sin(this.shake * 90) * shakeAmplitude * k : 0;
      this.root.style.transform = `translateX(${dx.toFixed(1)}px)`;

      this.flash = Math.max(0, this.flash - dt / CONFIG.ui.hitVignette.time);
      if (this.vignette) this.vignette.style.opacity = (this.flash * this.flashAlpha).toFixed(3);
   }

   reset() {
      this.trailValue = 1;
      this.trailWait = 0;
      this.shake = 0;
      this.flash = 0;
   }
}
