import * as THREE from 'three';

export function addBox(group, material, size, at) {
   const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
   mesh.position.set(...at);
   group.add(mesh);
   return mesh;
}

export function annularSectorGeometry({ innerRadius, outerRadius, startAngle, endAngle, height, segments = 4 }) {
   const points = [];
   for (let i = 0; i <= segments; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / segments;
      points.push(new THREE.Vector2(outerRadius * Math.cos(a), -outerRadius * Math.sin(a)));
   }
   for (let i = segments; i >= 0; i--) {
      const a = startAngle + ((endAngle - startAngle) * i) / segments;
      points.push(new THREE.Vector2(innerRadius * Math.cos(a), -innerRadius * Math.sin(a)));
   }
   const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: height, bevelEnabled: false });
   return geometry.rotateX(-Math.PI / 2);
}

export function ringSectorGeometry({ innerRadius, outerRadius, startAngle, endAngle, height, segments }) {
   const geometry = annularSectorGeometry({ innerRadius, outerRadius, startAngle, endAngle, height, segments });
   const position = geometry.getAttribute('position');
   const normal = geometry.getAttribute('normal');
   const epsilon = 1e-4;
   for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const r = Math.hypot(x, z);
      const radial = (normal.getX(i) * x + normal.getZ(i) * z) / r;
      if (Math.abs(normal.getY(i)) > epsilon || Math.abs(Math.abs(radial) - 1) > 0.05) continue;
      const sign = Math.abs(r - outerRadius) < Math.abs(r - innerRadius) ? 1 : -1;
      normal.setXYZ(i, (sign * x) / r, 0, (sign * z) / r);
   }
   return geometry;
}
