import { CONFIG } from '../core/config.js';

export class LoadingScreen {
   #root = document.getElementById('loading-screen');
   #fill = document.getElementById('loading-fill');
   #bar = document.getElementById('loading-bar');
   #label = document.getElementById('loading-label');
   #count = document.getElementById('loading-count');
   #errors = document.getElementById('loading-errors');
   #button = document.getElementById('start-button');
   #groupOf;
   #stage = null;
   #lastGroup = 'Baixando arquivos';
   #shownAt = performance.now();
   #onStart = [];
   #started = false;

   constructor({ manager, groupOf }) {
      this.#groupOf = groupOf;
      manager.onStart = (url, loaded, total) => this.#progress(url, loaded, total);
      manager.onProgress = (url, loaded, total) => this.#progress(url, loaded, total);
      this.#button.disabled = true;
      this.#button.textContent = 'Carregando...';
      this.#button.addEventListener('click', () => this.#start());
      if (this.#root) this.#root.style.transitionDuration = `${CONFIG.ui.loading.fadeTime}s`;
   }

   #progress(url, loaded, total) {
      if (loaded > 0 && !url.startsWith('etapa:')) this.#lastGroup = this.#groupOf(url);
      this.update({ loaded, total });
   }

   update({ loaded, total }) {
      const fraction = total > 0 ? loaded / total : 0;
      this.#fill.style.width = `${(fraction * 100).toFixed(1)}%`;
      this.#bar?.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
      this.#count.textContent = total > 0 ? `${loaded} de ${total}` : '';
      this.#label.textContent = this.#stage ?? this.#lastGroup;
   }

   stage(text) {
      this.#stage = text;
      this.#label.textContent = text ?? this.#lastGroup;
   }

   showErrors(urls) {
      if (!urls.length) return;
      this.#errors.hidden = false;
      this.#errors.textContent = '';
      const title = document.createElement('li');
      title.textContent = 'Não carregou (o jogo continua sem eles):';
      this.#errors.appendChild(title);
      for (const url of urls) {
         const item = document.createElement('li');
         item.textContent = url.split('/T3/')[1] ?? url;
         this.#errors.appendChild(item);
      }
   }

   ready() {
      const wait = Math.max(0, CONFIG.ui.loading.minVisible * 1000 - (performance.now() - this.#shownAt));
      setTimeout(() => {
         this.#stage = 'Pronto';
         this.#label.textContent = 'Pronto';
         this.#button.disabled = false;
         this.#button.textContent = 'START';
         this.#button.focus?.();
      }, wait);
   }

   onStart(callback) {
      this.#onStart.push(callback);
   }

   #start() {
      if (this.#started || this.#button.disabled) return;
      this.#started = true;
      for (const callback of this.#onStart) callback();
      this.#root?.classList.add('fade-out');
      setTimeout(() => this.#root?.classList.add('gone'), CONFIG.ui.loading.fadeTime * 1000);
   }
}

export function nextPaint() {
   return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}
