import { CONFIG } from '../core/config.js';

export class Crosshair {
   constructor(elementId = 'crosshair') {
      this.element = document.getElementById(elementId);
      this.visible = true;
      this.ready = true;
      this._pulseTimer = null;
      this.#build();
   }

   #build() {
      if (!this.element) return;
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', '22');
      svg.setAttribute('height', '22');
      svg.setAttribute('viewBox', '0 0 22 22');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.display = 'block';
      svg.style.filter = 'drop-shadow(0 0 2px rgba(0,0,0,0.9)) drop-shadow(0 1px 1px rgba(0,0,0,0.7))';

      const stroke = '#f0f4ff';
      const strokeWidth = '1.6';

      const line = (x1, y1, x2, y2) => {
         const el = document.createElementNS(NS, 'line');
         el.setAttribute('x1', x1);
         el.setAttribute('y1', y1);
         el.setAttribute('x2', x2);
         el.setAttribute('y2', y2);
         el.setAttribute('stroke', stroke);
         el.setAttribute('stroke-width', strokeWidth);
         el.setAttribute('stroke-linecap', 'round');
         return el;
      };

      svg.appendChild(line('11', '1', '11', '7'));
      svg.appendChild(line('11', '15', '11', '21'));
      svg.appendChild(line('1', '11', '7', '11'));
      svg.appendChild(line('15', '11', '21', '11'));

      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', '11');
      dot.setAttribute('cy', '11');
      dot.setAttribute('r', '1.2');
      dot.setAttribute('fill', stroke);
      svg.appendChild(dot);

      this.element.innerHTML = '';
      this.element.appendChild(svg);
      this.element.style.transition = 'transform 90ms ease-out';
      this.element.style.transform = 'translate(-50%, -50%) scale(1)';
   }

   setVisible(visible) {
      this.visible = visible;
      if (!this.element) return;
      this.element.style.display = visible ? '' : 'none';
   }

   setReady(ready) {
      if (!this.element || this.ready === ready) return;
      this.ready = ready;
      this.element.style.opacity = ready ? '1' : String(CONFIG.ui.crosshairReloadOpacity);
   }

   pulse() {
      if (!this.element || !this.visible) return;
      this.element.style.transform = 'translate(-50%, -50%) scale(1.28)';
      clearTimeout(this._pulseTimer);
      this._pulseTimer = setTimeout(() => {
         if (this.element) this.element.style.transform = 'translate(-50%, -50%) scale(1)';
      }, 90);
   }
}
