import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { createGlowMaterial } from '../world/materials.js';

function glow({ color, emissive, emissiveIntensity, opacity = 1 }) {
   const material = createGlowMaterial(color, emissive, emissiveIntensity);
   if (opacity < 1) {
      material.transparent = true;
      material.opacity = opacity;
      material.depthWrite = false;
   }
   return material;
}

const shared = {};
export function projectileMaterials(kind) {
   if (shared[kind]) return shared[kind];
   const p = CONFIG.enemies.kinds[kind].projectile;
   shared[kind] = {
      shell: glow({ color: p.color, emissive: p.emissive, emissiveIntensity: p.emissiveIntensity, opacity: p.opacity }),
      core: glow({ color: p.coreColor, emissive: p.coreColor, emissiveIntensity: p.coreIntensity }),
   };
   return shared[kind];
}

export function createProjectile(kind) {
   const p = CONFIG.enemies.kinds[kind].projectile;
   const { shell, core } = projectileMaterials(kind);
   const group = new THREE.Group();
   group.name = `projetil-${kind}`;

   if (kind === 'slime') {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(p.radius, 1), shell);
      const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(p.radius * 0.45, 0), core);
      lump.position.set(p.radius * 0.15, -p.radius * 0.1, 0);
      group.add(blob, lump);
      group.userData.animate = (time) => {
         const s = p.wobble * Math.sin(time * p.wobbleSpeed);
         blob.scale.set(1 + s, 1 - s, 1 + s * 0.5);
         lump.rotation.y = time * 3;
      };
   } else {
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(p.radius, 16, 12), shell);
      const nucleus = new THREE.Mesh(new THREE.SphereGeometry(p.radius * 0.5, 10, 8), core);
      group.add(bubble, nucleus);
      const fizz = [];
      const fizzGeometry = new THREE.SphereGeometry(p.radius * 0.22, 8, 6);
      for (let i = 0; i < p.bubbles; i++) {
         const b = new THREE.Mesh(fizzGeometry, core);
         const angle = (i / p.bubbles) * Math.PI * 2;
         b.userData.dir = new THREE.Vector3(Math.cos(angle), 0.8, Math.sin(angle)).normalize();
         b.userData.phase = i / p.bubbles;
         fizz.push(b);
         group.add(b);
      }
      group.userData.animate = (time) => {
         const pulse = 1 + 0.06 * Math.sin(time * p.wobbleSpeed);
         bubble.scale.setScalar(pulse);
         for (const b of fizz) {
            const k = (time * p.fizzSpeed + b.userData.phase) % 1;
            b.position.copy(b.userData.dir).multiplyScalar(k * p.radius * 0.95);
            b.scale.setScalar(0.4 + k);
         }
      };
   }
   group.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
   });
   return group;
}

export function createDroplet(kind, geometry) {
   const mesh = new THREE.Mesh(geometry, projectileMaterials(kind).shell);
   mesh.castShadow = false;
   return mesh;
}
