export class Hud {
   constructor(elementId = 'hud', enabled = true) {
      this.element = document.getElementById(elementId);
      this.enabled = enabled;
      if (this.element && !enabled) this.element.style.display = 'none';
   }

   set(fields) {
      if (!this.enabled || !this.element) return;
      this.element.textContent = Object.entries(fields)
         .map(([k, v]) => `${k.padEnd(10)} ${v}`)
         .join('\n');
   }
}
