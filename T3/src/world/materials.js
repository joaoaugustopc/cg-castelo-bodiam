import * as THREE from 'three';
import { setDefaultMaterial } from '../../../libs/util/util.js';
import { CONFIG } from '../core/config.js';
import { texture, textureSet } from '../core/assets.js';

const texturedCache = new Map();

export const MATERIALS = {
   ground: createTexturedMaterial('grass'),
   stone: createTexturedMaterial('stoneWall'),
   stoneDark: createTexturedMaterial('stoneWall', { color: CONFIG.textures.stoneWallShade }),
   stoneLight: createTexturedMaterial('stoneTrim'),
   wood: createTexturedMaterial('woodPlanks'),
   floor: createTexturedMaterial('flagstone'),
   plaster: createTexturedMaterial('plaster'),
   woodFloor: createTexturedMaterial('woodFloor'),
   dirt: createTexturedMaterial('dirt'),
   dirtDark: createTexturedMaterial('dirt', { color: CONFIG.textures.dirtShade }),
   slit: setDefaultMaterial('rgb(24, 20, 18)'),
   sand: createTexturedMaterial('gravel'),
   sandDark: createTexturedMaterial('gravel', { color: CONFIG.textures.gravelShade }),
   foundation: createTexturedMaterial('stoneDamp'),
   iron: createTexturedMaterial('iron'),
   stock: createTexturedMaterial('stock'),
   woodDark: createTexturedMaterial('stock', { color: CONFIG.textures.weapon.grooveTint }),
   prod: createTexturedMaterial('stock', { color: CONFIG.textures.weapon.prodTint }),
   string: createTexturedMaterial('rope'),
   shieldPlanks: createTexturedMaterial('shieldPlanks'),
   leather: createTexturedMaterial('leather'),
   boltShaft: createTexturedMaterial('shieldPlanks'),
   featherLead: setDefaultMaterial('rgb(168, 36, 30)'),
   feather: setDefaultMaterial('rgb(232, 226, 210)'),
};

export function createTexturedMaterial(setName, { color, normalScale } = {}) {
   const key = `${setName}|${color ?? ''}|${normalScale ?? ''}`;
   if (texturedCache.has(key)) return texturedCache.get(key);
   const set = textureSet(setName);
   const material = setDefaultMaterial(null, set.map);
   material.color.set(color ?? set.tint);
   if (set.normalMap) {
      material.normalMap = set.normalMap;
      const scale = normalScale ?? set.normalScale;
      material.normalScale.set(scale, scale);
   }
   material.name = setName;
   material.userData.tile = set.tile;
   material.userData.textureSet = setName;
   texturedCache.set(key, material);
   return material;
}

export function createEmblemMaterial(index) {
   const { emissive, emblem } = CONFIG.keys.palette[index];
   const material = setDefaultMaterial(null, texture(emblem));
   material.color.set('white');
   material.normalMap = texture(`${emblem}Normal`);
   material.emissive.set(emissive);
   material.emissiveMap = texture(`${emblem}Glow`);
   material.emissiveIntensity = CONFIG.portal.pedestal.emblemGlow.idle;
   material.name = emblem;
   return material;
}

export const SHADER_MATERIALS = ['sky', 'water', 'fire'];

export function createKeyMaterial(index = 0) {
   const { palette } = CONFIG.keys;
   const { color, emissive } = palette[index % palette.length];
   const { emissiveIntensity, specular, shininess } = CONFIG.keys.material;
   const material = new THREE.MeshPhongMaterial({ color, emissive, emissiveIntensity, specular, shininess });
   material.userData.isKeyMaterial = true;
   return material;
}

export function createGlowMaterial(color, emissive, emissiveIntensity) {
   const material = setDefaultMaterial(color);
   material.emissive.set(emissive);
   material.emissiveIntensity = emissiveIntensity;
   return material;
}

export function lambertize(object) {
   object.traverse((child) => {
      if (!child.isMesh) return;
      const convert = (source) => {
         const material = setDefaultMaterial(source.color ?? 0xffffff, source.map ?? null);
         if (source.map) material.color.set(source.color ?? 0xffffff);
         if (source.emissive) {
            material.emissive.copy(source.emissive);
            material.emissiveIntensity = source.emissiveIntensity ?? 1;
         }
         material.vertexColors = source.vertexColors;
         material.side = source.side;
         material.name = source.name;
         source.dispose();
         return material;
      };
      child.material = Array.isArray(child.material) ? child.material.map(convert) : convert(child.material);
   });
   return object;
}

export function findMaterialViolations(root) {
   const problems = [];
   root.traverse((child) => {
      if (!child.isMesh || !child.visible) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
         const ok = material.isMeshLambertMaterial
            || (material.isMeshPhongMaterial && material.userData.isKeyMaterial)
            || (material.isShaderMaterial && SHADER_MATERIALS.includes(material.userData.shader));
         if (!ok) problems.push(`${child.name || child.type} usa ${material.type}`);
      }
   });
   return problems;
}
