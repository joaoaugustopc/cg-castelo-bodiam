import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { events } from '../core/events.js';
import { SOUND_TABLE } from './soundTable.js';

export class AudioSystem {
   constructor({ scene, camera, sound }) {
      this.scene = scene;
      this.camera = camera;
      this.sound = sound;
      this.listener = null;
      this.musicOn = true;
      this.paused = false;
      this.voices = new Map();
   }

   start() {
      if (this.listener) return;
      if (typeof globalThis.AudioContext !== 'function' && typeof globalThis.webkitAudioContext !== 'function') return;
      this.listener = new THREE.AudioListener();
      this.camera.add(this.listener);
      const { musicVolume } = CONFIG.audio;
      const buffer = this.sound('music');
      if (buffer) {
         this.music = new THREE.Audio(this.listener);
         this.music.setBuffer(buffer);
         this.music.setLoop(true);
         this.music.setVolume(musicVolume);
         if (this.musicOn) this.music.play();
      }
      for (const [type, entry] of Object.entries(SOUND_TABLE)) {
         events.on(type, (payload) => this.#play(entry, payload));
      }
   }

   setCamera(camera) {
      this.camera = camera;
      if (this.listener) camera.add(this.listener);
   }

   toggleMusic() {
      this.musicOn = !this.musicOn;
      if (!this.music) return;
      if (this.musicOn) this.music.play();
      else this.music.pause();
   }

   setPaused(paused) {
      if (paused === this.paused || !this.listener) return;
      this.paused = paused;
      const { musicVolume, pausedMusicFactor } = CONFIG.audio;
      this.music?.setVolume(musicVolume * (paused ? pausedMusicFactor : 1));
   }

   #play(entry, payload) {
      if (this.paused) return;
      const name = typeof entry.sound === 'function' ? entry.sound(payload) : entry.sound;
      const voice = this.#voice(name, entry.positional);
      if (!voice) return;
      voice.setVolume(entry.volume * CONFIG.audio.effectsVolume);
      if (entry.positional && payload.position) {
         voice.parent.position.copy(payload.position);
         voice.parent.updateMatrixWorld();
      }
      if (voice.isPlaying) voice.stop();
      voice.play();
   }

   #voice(name, positional) {
      if (!this.voices.has(name)) {
         const buffer = this.sound(name);
         if (!buffer) return null;
         const { maxVoices, refDistance, rolloffFactor, maxDistance } = CONFIG.audio;
         const list = [];
         for (let i = 0; i < maxVoices; i++) {
            let voice;
            if (positional) {
               voice = new THREE.PositionalAudio(this.listener);
               voice.setRefDistance(refDistance);
               voice.setRolloffFactor(rolloffFactor);
               voice.setMaxDistance(maxDistance);
               voice.setDistanceModel('inverse');
               const holder = new THREE.Object3D();
               holder.add(voice);
               this.scene.add(holder);
            } else {
               voice = new THREE.Audio(this.listener);
            }
            voice.setBuffer(buffer);
            list.push(voice);
         }
         this.voices.set(name, { list, next: 0 });
      }
      const pool = this.voices.get(name);
      const free = pool.list.find((v) => !v.isPlaying);
      if (free) return free;
      const oldest = pool.list[pool.next];
      pool.next = (pool.next + 1) % pool.list.length;
      return oldest;
   }
}
