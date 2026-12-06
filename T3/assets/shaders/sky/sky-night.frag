uniform float time;
uniform float opacity;
uniform vec3 moonDir;
uniform vec3 moonGlow;
uniform vec3 moonDisc;
uniform float moonDiscCos;
uniform vec3 horizonColor;
uniform vec3 zenithColor;
uniform vec3 cloudColor;
uniform vec2 wind;
uniform float cloudScale;
uniform float starDensity;
uniform float starChance;
uniform float starSpin;
uniform float twinkleSpeed;
uniform vec3 celestialAxis;

varying vec3 vDir;

float hash(vec2 p) {
   return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
   vec2 i = floor(p);
   vec2 f = fract(p);
   vec2 u = f * f * (3.0 - 2.0 * f);
   return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm2(vec2 p) {
   return 0.65 * noise(p) + 0.35 * noise(p * 2.03 + 17.0);
}

vec3 rotateAround(vec3 v, vec3 k, float a) {
   float c = cos(a);
   float s = sin(a);
   return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}

void main() {
   vec3 dir = normalize(vDir);
   float up = max(dir.y, 0.0);

   vec3 color = mix(horizonColor, zenithColor, pow(up, 0.5));

   vec3 s = rotateAround(dir, celestialAxis, -time * starSpin);
   vec3 a = abs(s);
   vec2 face;
   float faceId;
   if (a.x >= a.y && a.x >= a.z) { face = s.yz / a.x; faceId = s.x > 0.0 ? 1.0 : 2.0; }
   else if (a.y >= a.z)          { face = s.xz / a.y; faceId = s.y > 0.0 ? 3.0 : 4.0; }
   else                          { face = s.xy / a.z; faceId = s.z > 0.0 ? 5.0 : 6.0; }
   vec2 grid = face * starDensity;
   vec2 cell = floor(grid) + faceId * 1000.0;
   vec2 inCell = fract(grid);
   float star = 0.0;
   float chance = hash(cell);
   if (chance < starChance) {
      vec2 center = 0.25 + 0.5 * vec2(hash(cell + 3.1), hash(cell + 7.7));
      float size = mix(0.05, 0.16, hash(cell + 11.3));
      float disc = smoothstep(size, 0.0, length(inCell - center));
      float phase = hash(cell + 19.1) * 6.2832;
      float twinkle = 0.55 + 0.45 * sin(time * twinkleSpeed * (0.6 + chance / starChance) + phase);
      star = disc * twinkle;
   }
   star *= smoothstep(0.0, 0.15, dir.y);
   color += vec3(star);

   float toMoon = max(dot(dir, moonDir), 0.0);
   color += moonGlow * (0.6 * pow(toMoon, 200.0) + 0.12 * pow(toMoon, 8.0));
   color = max(color, moonDisc * smoothstep(moonDiscCos - 0.0001, moonDiscCos, toMoon));

   vec2 plane = dir.xz / max(dir.y, 0.05) * cloudScale + wind * time;
   float cloud = smoothstep(0.52, 0.8, fbm2(plane)) * smoothstep(0.02, 0.3, dir.y);
   color = mix(color, cloudColor, cloud * 0.75);

   if (dir.y < 0.0) color = horizonColor;

   gl_FragColor = vec4(color, opacity);
   #include <colorspace_fragment>
}
