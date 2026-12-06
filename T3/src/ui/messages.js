import { CONFIG } from '../core/config.js';

export class Messages {
   constructor() {
      this.element = document.getElementById('message');
      this.timer = 0;
   }

   show(text, { seconds = CONFIG.ui.message.seconds } = {}) {
      if (!this.element) return;
      this.element.textContent = text;
      this.element.classList.remove('hidden');
      this.timer = seconds;
   }

   update(dt) {
      if (this.timer <= 0) return;
      this.timer -= dt;
      if (this.timer <= 0) this.element?.classList.add('hidden');
   }

   hide() {
      this.timer = 0;
      this.element?.classList.add('hidden');
   }
}
