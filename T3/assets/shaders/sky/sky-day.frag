uniform float time;
uniform float opacity;
uniform vec3 sunDir;
uniform vec3 sunGlow;
uniform vec3 sunDisc;
uniform float sunDiscCos;
uniform vec3 horizonColor;
uniform vec3 zenithColor;
uniform vec3 cloudColor;
uniform vec2 wind;
uniform float cloudScale;
uniform float coverage;
uniform float softness;

varying vec3 vDir;

float hash(vec2 p) {
   return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
   vec2 i = floor(p);
   vec2 f = fract(p);
   vec2 u = f * f * (3.0 - 2.0 * f);
   float a = hash(i);
   float b = hash(i + vec2(1.0, 0.0));
   float c = hash(i + vec2(0.0, 1.0));
   float d = hash(i + vec2(1.0, 1.0));
   return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
   float value = 0.0;
   float amplitude = 0.5;
   for (int i = 0; i < 4; i++) {
      value += amplitude * noise(p);
      p = p * 2.03 + 17.0;
      amplitude *= 0.5;
   }
   return value;
}

void main() {
   vec3 dir = normalize(vDir);
   float up = max(dir.y, 0.0);

   vec3 color = mix(horizonColor, zenithColor, pow(up, 0.6));

   float toSun = max(dot(dir, sunDir), 0.0);
   color += sunGlow * (0.8 * pow(toSun, 64.0) + 0.25 * pow(toSun, 4.0));
   color += sunDisc * smoothstep(sunDiscCos - 0.00012, sunDiscCos, toSun);

   vec2 plane = dir.xz / max(dir.y, 0.05) * cloudScale + wind * time;
   float density = fbm(plane);
   float cloud = smoothstep(coverage, coverage + softness, density);
   cloud *= smoothstep(0.02, 0.25, dir.y);
   vec3 lit = cloudColor * (0.78 + 0.22 * pow(toSun, 2.0));
   color = mix(color, lit, cloud * 0.9);

   if (dir.y < 0.0) color = horizonColor;

   gl_FragColor = vec4(color, opacity);
   #include <colorspace_fragment>
}
