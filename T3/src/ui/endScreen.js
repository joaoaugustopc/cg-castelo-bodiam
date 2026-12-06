export class EndScreen {
   constructor() {
      this.root = document.getElementById('end-screen');
      this.title = document.getElementById('end-title');
      this.detail = document.getElementById('end-detail');
      this.button = document.getElementById('end-button');
      this.onRestart = null;
      this.button?.addEventListener('click', () => this.onRestart?.());
   }

   show(kind, seconds) {
      if (!this.root) return;
      const minutes = Math.floor(seconds / 60);
      const rest = Math.floor(seconds % 60).toString().padStart(2, '0');
      this.root.dataset.kind = kind;
      this.title.textContent = kind === 'dead' ? 'Você morreu' : 'Você escapou de Bodiam';
      this.detail.textContent = kind === 'dead'
         ? 'Os monstros do castelo foram mais fortes desta vez.'
         : `Portal fechado em ${minutes}:${rest}.`;
      this.button.textContent = kind === 'dead' ? 'Reiniciar' : 'Jogar de novo';
      this.root.classList.remove('hidden');
   }

   hide() {
      this.root?.classList.add('hidden');
   }
}
