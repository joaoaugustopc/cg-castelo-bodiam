import * as THREE from 'three';
import { GLTFLoader } from '../../../build/jsm/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';

export const manager = new THREE.LoadingManager();

export const progress = { loaded: 0, total: 0 };
{
   const { itemStart, itemEnd } = manager;
   manager.itemStart = function (url) {
      progress.total++;
      itemStart.call(this, url);
   };
   manager.itemEnd = function (url) {
      progress.loaded++;
      itemEnd.call(this, url);
   };
}

export const MANIFEST = {
   textureSets: {
      stoneWall: { color: '../../assets/textures/castle/stone-wall-color.jpg', normal: '../../assets/textures/castle/stone-wall-normal.jpg' },
      stoneTrim: { color: '../../assets/textures/castle/stone-trim-color.jpg', normal: '../../assets/textures/castle/stone-trim-normal.jpg' },
      stoneDamp: { color: '../../assets/textures/castle/stone-damp-color.jpg', normal: '../../assets/textures/castle/stone-damp-normal.jpg' },
      grass: { color: '../../assets/textures/ground/grass-color.jpg', normal: '../../assets/textures/ground/grass-normal.jpg' },
      dirt: { color: '../../assets/textures/ground/dirt-color.jpg', normal: '../../assets/textures/ground/dirt-normal.jpg' },
      gravel: { color: '../../assets/textures/ground/gravel-color.jpg', normal: '../../assets/textures/ground/gravel-normal.jpg' },
      woodPlanks: { color: '../../assets/textures/wood/wood-planks-color.jpg', normal: '../../assets/textures/wood/wood-planks-normal.jpg' },
      iron: { color: '../../assets/textures/wood/iron-color.jpg', normal: '../../assets/textures/wood/iron-normal.jpg' },
      flagstone: { color: '../../assets/textures/interior/flagstone-color.jpg', normal: '../../assets/textures/interior/flagstone-normal.jpg' },
      plaster: { color: '../../assets/textures/interior/plaster-color.jpg', normal: '../../assets/textures/interior/plaster-normal.jpg' },
      woodFloor: { color: '../../assets/textures/interior/wood-floor-color.jpg', normal: '../../assets/textures/interior/wood-floor-normal.jpg' },
      stock: { color: '../../assets/textures/weapons/stock-color.jpg', normal: '../../assets/textures/weapons/stock-normal.jpg' },
      shieldPlanks: { color: '../../assets/textures/weapons/shield-planks-color.jpg', normal: '../../assets/textures/weapons/shield-planks-normal.jpg' },
      rope: { color: '../../assets/textures/weapons/rope-color.jpg', normal: '../../assets/textures/weapons/rope-normal.jpg' },
      leather: { color: '../../assets/textures/weapons/leather-color.jpg', normal: '../../assets/textures/weapons/leather-normal.jpg' },
   },
   textures: {
      emblemGold: { path: '../../assets/textures/pedestals/emblem-gold-color.jpg' },
      emblemGoldNormal: { path: '../../assets/textures/pedestals/emblem-gold-normal.jpg', color: false },
      emblemGoldGlow: { path: '../../assets/textures/pedestals/emblem-gold-glow.jpg' },
      emblemRuby: { path: '../../assets/textures/pedestals/emblem-ruby-color.jpg' },
      emblemRubyNormal: { path: '../../assets/textures/pedestals/emblem-ruby-normal.jpg', color: false },
      emblemRubyGlow: { path: '../../assets/textures/pedestals/emblem-ruby-glow.jpg' },
      emblemSapphire: { path: '../../assets/textures/pedestals/emblem-sapphire-color.jpg' },
      emblemSapphireNormal: { path: '../../assets/textures/pedestals/emblem-sapphire-normal.jpg', color: false },
      emblemSapphireGlow: { path: '../../assets/textures/pedestals/emblem-sapphire-glow.jpg' },
      emblemEmerald: { path: '../../assets/textures/pedestals/emblem-emerald-color.jpg' },
      emblemEmeraldNormal: { path: '../../assets/textures/pedestals/emblem-emerald-normal.jpg', color: false },
      emblemEmeraldGlow: { path: '../../assets/textures/pedestals/emblem-emerald-glow.jpg' },
      vortex: { path: '../../assets/textures/portal/vortex.jpg' },
      waterNormals: { path: '../../../assets/textures/NormalMapping/waternormals.jpg', color: false },
      fireTex: { path: '../../../assets/textures/fire.png', color: false },
   },
   models: {
      slime: '../../assets/models/pink-slime.glb',
      blob: '../../assets/models/green-blob.glb',
      pine: '../../assets/models/trees/pine.glb',
      oak: '../../assets/models/trees/oak.glb',
      torch: '../../assets/models/torch.glb',
   },
   sounds: {
      fire: '../../assets/sounds/fire.wav',
      hurt: '../../assets/sounds/hurt.wav',
      block: '../../assets/sounds/block.wav',
      keyPickup: '../../assets/sounds/key-pickup.wav',
      keyPlaced: '../../assets/sounds/key-placed.wav',
      slimeHit: '../../assets/sounds/slime-hit.wav',
      blobHit: '../../assets/sounds/blob-hit.wav',
      slimeShoot: '../../assets/sounds/slime-shoot.wav',
      blobShoot: '../../assets/sounds/blob-shoot.wav',
      slimeDie: '../../assets/sounds/slime-die.wav',
      blobDie: '../../assets/sounds/blob-die.wav',
      door: '../../assets/sounds/door.wav',
      portalOpen: '../../assets/sounds/portal-open.wav',
      portalClose: '../../assets/sounds/portal-close.wav',
      music: '../../assets/sounds/music.wav',
   },
   shaders: {
      skyVert: '../../assets/shaders/sky/sky.vert',
      skyDayFrag: '../../assets/shaders/sky/sky-day.frag',
      skyNightFrag: '../../assets/shaders/sky/sky-night.frag',
      fireVert: '../../../assets/shaders/fire/fire.vert',
      fireFrag: '../../../assets/shaders/fire/fire.frag',
   },
};

const GROUPS = [
   ['etapa:castelo', 'Construindo o castelo'],
   ['etapa:shaders', 'Compilando shaders'],
   ['/textures/castle/', 'Texturas do castelo'],
   ['/textures/weapons/', 'Texturas das armas'],
   ['/textures/pedestals/', 'Pedestais e portal'],
   ['/textures/portal/', 'Pedestais e portal'],
   ['/textures/NormalMapping/', 'Água'],
   ['/textures/fire', 'Fogo'],
   ['/textures/', 'Texturas do mundo'],
   ['/models/trees/', 'Árvores'],
   ['/models/torch', 'Tochas'],
   ['/models/', 'Inimigos'],
   ['/sounds/', 'Sons'],
   ['/shaders/', 'Shaders'],
];

export function groupOf(url) {
   const clean = url.split('#')[0];
   return GROUPS.find(([prefix]) => clean.includes(prefix))?.[1] ?? 'Assets';
}

const resolve = (path) => new URL(path, import.meta.url).href;

const textureSets = new Map();
const textures = new Map();
const models = new Map();
const sounds = new Map();
const shaders = new Map();
export const failures = [];

let maxAnisotropy = 1;

function newTexture({ color }) {
   const texture = new THREE.Texture();
   texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
   texture.wrapS = THREE.RepeatWrapping;
   texture.wrapT = THREE.RepeatWrapping;
   texture.anisotropy = maxAnisotropy;
   return texture;
}

function ensureTextureEntries() {
   for (const [name, entry] of Object.entries(MANIFEST.textureSets)) {
      if (textureSets.has(name)) continue;
      const cfg = CONFIG.textures[name] ?? {};
      textureSets.set(name, {
         name,
         map: newTexture({ color: true }),
         normalMap: entry.normal ? newTexture({ color: false }) : null,
         tile: cfg.tile ?? 1,
         normalScale: cfg.normalScale ?? 1,
         tint: cfg.tint ?? 'rgb(255, 255, 255)',
      });
   }
   for (const [name, entry] of Object.entries(MANIFEST.textures)) {
      if (!textures.has(name)) textures.set(name, newTexture({ color: entry.color !== false }));
   }
}
ensureTextureEntries();

export function setMaxAnisotropy(gpuMax) {
   maxAnisotropy = Math.max(1, Math.min(CONFIG.render.maxAnisotropy, gpuMax));
   for (const texture of allTextures()) texture.anisotropy = maxAnisotropy;
}

export function allTextures() {
   const list = [...textures.values()];
   for (const set of textureSets.values()) {
      list.push(set.map);
      if (set.normalMap) list.push(set.normalMap);
   }
   return list;
}

let loading = null;

function fallbackImage(color) {
   if (typeof document === 'undefined') return null;
   const canvas = document.createElement('canvas');
   canvas.width = 2;
   canvas.height = 2;
   const context = canvas.getContext?.('2d');
   if (!context) return null;
   context.fillStyle = color ? 'rgb(200, 200, 200)' : 'rgb(128, 128, 255)';
   context.fillRect(0, 0, 2, 2);
   return canvas;
}

export function finishStage(name) {
   manager.itemEnd(`etapa:${name}`);
}

export function loadAll({ stages = [] } = {}) {
   if (loading) return loading;
   ensureTextureEntries();
   for (const name of stages) manager.itemStart(`etapa:${name}`);
   const imageLoader = new THREE.ImageLoader(manager);
   const gltfLoader = new GLTFLoader(manager);
   const textLoader = new THREE.FileLoader(manager);
   const binaryLoader = new THREE.FileLoader(manager);
   binaryLoader.setResponseType('arraybuffer');
   const pending = [];

   const request = (url, start) => pending.push(new Promise((done) => {
      start(done, (error) => {
         failures.push(url);
         console.error(`Asset nao carregou: ${url}`, error?.message ?? '');
         done();
      });
   }));

   const fillTexture = (texture, path) => {
      const url = resolve(path);
      request(url, (done, fail) => imageLoader.load(url, (image) => {
         texture.image = image;
         texture.needsUpdate = true;
         done();
      }, undefined, (error) => {
         const image = fallbackImage(texture.colorSpace === THREE.SRGBColorSpace);
         if (image) {
            texture.image = image;
            texture.needsUpdate = true;
         }
         fail(error);
      }));
   };

   for (const [name, entry] of Object.entries(MANIFEST.textureSets)) {
      const set = textureSets.get(name);
      fillTexture(set.map, entry.color);
      if (entry.normal) fillTexture(set.normalMap, entry.normal);
   }
   for (const [name, entry] of Object.entries(MANIFEST.textures)) fillTexture(textures.get(name), entry.path);

   for (const [name, path] of Object.entries(MANIFEST.models)) {
      const url = resolve(path);
      request(url, (done, fail) => gltfLoader.load(url, (gltf) => {
         models.set(name, gltf);
         done();
      }, undefined, fail));
   }

   for (const [name, path] of Object.entries(MANIFEST.shaders)) {
      const url = resolve(path);
      request(url, (done, fail) => textLoader.load(url, (text) => {
         shaders.set(name, text);
         done();
      }, undefined, fail));
   }

   const decoder = typeof OfflineAudioContext === 'function' ? new OfflineAudioContext(1, 1, 44100) : null;
   for (const [name, path] of Object.entries(MANIFEST.sounds)) {
      const url = resolve(path);
      const decodeItem = `${url}#decode`;
      manager.itemStart(decodeItem);
      request(url, (done, fail) => binaryLoader.load(url, (data) => {
         if (!decoder) {
            manager.itemEnd(decodeItem);
            done();
            return;
         }
         decoder.decodeAudioData(data).then((buffer) => {
            sounds.set(name, buffer);
            done();
         }, fail).finally(() => manager.itemEnd(decodeItem));
      }, undefined, (error) => {
         manager.itemEnd(decodeItem);
         fail(error);
      }));
   }

   loading = Promise.all(pending).then(() => ({ failures: [...failures] }));
   return loading;
}

function lookup(map, kind, name) {
   if (!map.has(name) && !(name in MANIFEST[kind])) throw new Error(`Asset desconhecido: ${kind}.${name}`);
   return map.get(name) ?? null;
}

export function textureSet(name) {
   return lookup(textureSets, 'textureSets', name);
}

export function texture(name) {
   return lookup(textures, 'textures', name);
}

export function model(name) {
   return lookup(models, 'models', name);
}

export function sound(name) {
   return lookup(sounds, 'sounds', name);
}

export function shader(name) {
   return lookup(shaders, 'shaders', name);
}
