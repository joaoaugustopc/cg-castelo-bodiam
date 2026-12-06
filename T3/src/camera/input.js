export class InputState {
   constructor(domElement = document.body) {
      this.domElement = domElement;

      this.move = { forward: false, backward: false, left: false, right: false, sprint: false };
      this.look = { dx: 0, dy: 0 };

      this.pendingShots = 0;
      this.pendingCameraToggle = false;
      this.pendingJump = false;
      this.pendingDayNightToggle = false;
      this.pendingKeysToggle = false;
      this.pendingMusicToggle = false;
      this.pendingInvincibleToggle = false;
      this.shieldHeld = false;

      this.#bindKeyboard();
      this.#bindMouse();
   }

   static #MOVE_KEYS = {
      KeyW: 'forward', ArrowUp: 'forward',
      KeyS: 'backward', ArrowDown: 'backward',
      KeyA: 'left', ArrowLeft: 'left',
      KeyD: 'right', ArrowRight: 'right',
   };

   static #SCROLLING_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
   static #SPRINT_KEYS = new Set(['ShiftLeft', 'ShiftRight']);

   #bindKeyboard() {
      window.addEventListener('keydown', (event) => {
         if (InputState.#SCROLLING_KEYS.has(event.code)) event.preventDefault();

         const axis = InputState.#MOVE_KEYS[event.code];
         if (axis) this.move[axis] = true;
         else if (InputState.#SPRINT_KEYS.has(event.code)) this.move.sprint = true;
         else if (event.code === 'Space' && !event.repeat) this.pendingJump = true;
         else if (event.code === 'KeyC') this.pendingCameraToggle = true;
         else if (event.code === 'KeyH' && !event.repeat) this.pendingDayNightToggle = true;
         else if (event.code === 'KeyK' && !event.repeat) this.pendingKeysToggle = true;
         else if (event.code === 'KeyQ' && !event.repeat) this.pendingMusicToggle = true;
         else if (event.code === 'KeyG' && !event.repeat) this.pendingInvincibleToggle = true;
      });

      window.addEventListener('keyup', (event) => {
         const axis = InputState.#MOVE_KEYS[event.code];
         if (axis) this.move[axis] = false;
         else if (InputState.#SPRINT_KEYS.has(event.code)) this.move.sprint = false;
      });

      window.addEventListener('blur', () => {
         for (const key of Object.keys(this.move)) this.move[key] = false;
         this.shieldHeld = false;
      });
   }

   #bindMouse() {
      this.domElement.addEventListener('mousemove', (event) => {
         this.look.dx += event.movementX;
         this.look.dy += event.movementY;
      });

      this.domElement.addEventListener('mousedown', (event) => {
         if (event.button === 0) this.pendingShots++;
         else if (event.button === 2) this.shieldHeld = true;
      });
      window.addEventListener('mouseup', (event) => {
         if (event.button === 2) this.shieldHeld = false;
      });
      document.addEventListener('pointerlockchange', () => {
         if (document.pointerLockElement !== this.domElement) this.shieldHeld = false;
      });

      this.domElement.addEventListener('contextmenu', (event) => event.preventDefault());
   }

   clearPending() {
      for (const key of Object.keys(this.move)) this.move[key] = false;
      this.pendingShots = 0;
      this.pendingCameraToggle = false;
      this.pendingJump = false;
      this.pendingDayNightToggle = false;
      this.pendingKeysToggle = false;
      this.pendingMusicToggle = false;
      this.pendingInvincibleToggle = false;
      this.shieldHeld = false;
      this.endFrame();
   }

   endFrame() {
      this.look.dx = 0;
      this.look.dy = 0;
   }

   consumeShots() {
      const n = this.pendingShots;
      this.pendingShots = 0;
      return n;
   }

   consumeJump() {
      const j = this.pendingJump;
      this.pendingJump = false;
      return j;
   }

   consumeDayNightToggle() {
      const t = this.pendingDayNightToggle;
      this.pendingDayNightToggle = false;
      return t;
   }

   consumeKeysToggle() {
      const t = this.pendingKeysToggle;
      this.pendingKeysToggle = false;
      return t;
   }

   consumeInvincibleToggle() {
      const t = this.pendingInvincibleToggle;
      this.pendingInvincibleToggle = false;
      return t;
   }

   consumeMusicToggle() {
      const t = this.pendingMusicToggle;
      this.pendingMusicToggle = false;
      return t;
   }

   consumeCameraToggle() {
      const t = this.pendingCameraToggle;
      this.pendingCameraToggle = false;
      return t;
   }
}
