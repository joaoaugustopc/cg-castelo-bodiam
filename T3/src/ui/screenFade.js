import { CONFIG } from '../core/config.js';

export class ScreenFade {
   constructor(elementId = 'fade') {
      this.element = document.getElementById(elementId);
      this.busy = false;
      if (this.element) this.element.style.transitionDuration = `${CONFIG.ui.fade.fadeMs}ms`;
   }

   flash(onDark) {
      if (this.busy) return;
      this.busy = true;
      const { fadeMs, holdMs } = CONFIG.ui.fade;
      this.element?.classList.add('on');
      setTimeout(() => {
         onDark();
         setTimeout(() => {
            this.element?.classList.remove('on');
            this.busy = false;
         }, holdMs);
      }, fadeMs);
   }
}
