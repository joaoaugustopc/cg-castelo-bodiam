import { events } from './events.js';

export const GameState = Object.freeze({
   LOADING: 'loading',
   READY: 'ready',
   PLAYING: 'playing',
   PAUSED: 'paused',
   DEAD: 'dead',
   WON: 'won',
});

export class Game {
   #state = GameState.LOADING;
   #resets = [];

   elapsed = 0;

   get state() {
      return this.#state;
   }

   get worldRunning() {
      return this.#state === GameState.PLAYING;
   }

   get inMatch() {
      return this.#state === GameState.PLAYING || this.#state === GameState.PAUSED;
   }

   ready() {
      if (this.#state === GameState.LOADING) this.#state = GameState.READY;
   }

   start() {
      if (this.#state !== GameState.READY) return;
      this.#state = GameState.PLAYING;
      events.emit('game:start');
   }

   setPaused(paused) {
      if (paused && this.#state === GameState.PLAYING) this.#state = GameState.PAUSED;
      else if (!paused && this.#state === GameState.PAUSED) this.#state = GameState.PLAYING;
   }

   tick(dt) {
      if (this.#state === GameState.PLAYING) this.elapsed += dt;
   }

   die() {
      if (!this.inMatch) return;
      this.#state = GameState.DEAD;
   }

   win() {
      if (!this.inMatch) return;
      this.#state = GameState.WON;
      events.emit('game:won', { elapsed: this.elapsed });
   }

   onRestart(reset) {
      this.#resets.push(reset);
   }

   restart() {
      if (this.#state !== GameState.DEAD && this.#state !== GameState.WON) return;
      for (const reset of this.#resets) reset();
      this.elapsed = 0;
      this.#state = GameState.PLAYING;
      events.emit('game:restart');
   }
}
