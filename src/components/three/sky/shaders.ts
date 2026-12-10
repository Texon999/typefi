import { Vector2 } from "three";

/* Shaders de la escena celeste. Todo se dibuja con blending aditivo sobre un
   cielo profundo, de modo que los brillos se acumulan como luz real. */

const NOISE = /* glsl */ `
float skyHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = skyHash(i);
  float b = skyHash(i + vec2(1.0, 0.0));
  float c = skyHash(i + vec2(0.0, 1.0));
  float d = skyHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float skyFbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * skyNoise(p);
    p = p * 2.03 + 11.7;
    amplitude *= 0.5;
  }
  return value;
}
`;

/* Trama ordenada 4x4 y cuantización de color: el cielo se pinta por bandas
   planas, como en un juego de 16 bits, en lugar de con degradados suaves. */
const DITHER = /* glsl */ `
float skyBayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float skyBayer(vec2 a) {
  return skyBayer2(0.5 * a) * 0.25 + skyBayer2(a);
}
vec3 skyQuantize(vec3 color, float levels, vec2 fragCoord) {
  vec3 c = pow(max(color, 0.0), vec3(1.0 / 2.2));
  float dither = 0.18 + skyBayer(fragCoord) * 0.64;
  c = floor(c * levels + dither) / levels;
  return pow(c, vec3(2.2));
}
`;

export const backgroundVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const backgroundFragment = /* glsl */ `
${NOISE}
${DITHER}
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uBase;
uniform vec3 uNebA;
uniform vec3 uNebB;
uniform float uDim;

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float d = length(p * vec2(0.82, 1.06));

  vec3 col = mix(uBase * 1.75, uBase * 0.45, smoothstep(0.0, 0.98, d));

  // Banda tenue de la Vía Láctea, en diagonal.
  float band = exp(-pow(dot(p, vec2(-0.46, 0.89)) * 2.35, 2.0));
  float grain = skyFbm(p * 3.7 + vec2(uTime * 0.006, -uTime * 0.004));
  col += vec3(0.015, 0.018, 0.034) * band * (0.3 + 0.7 * grain);

  // Nebulosas: dos capas lentas que tiñen el cielo según la categoría.
  float n1 = skyFbm(p * 2.1 + vec2(uTime * 0.0045, uTime * 0.0015) + 4.0);
  col += uNebA * smoothstep(0.55, 0.95, n1) * 0.24;
  float n2 = skyFbm(p * 1.55 - vec2(uTime * 0.003, -uTime * 0.001) + 21.0);
  col += uNebB * smoothstep(0.55, 0.97, n2) * 0.2;

  col *= 1.0 - smoothstep(0.45, 1.3, d) * 0.62;
  col *= uDim;

  gl_FragColor = vec4(skyQuantize(col, 16.0, gl_FragCoord.xy), 1.0);
}
`;

export const starVertex = /* glsl */ `
attribute vec3 aColor;
attribute vec4 aP; // x: tamaño, y: profundidad (paralaje), z: fase, w: brillo base
attribute vec2 aT; // x: velocidad de centelleo, y: amplitud
uniform float uTime;
uniform float uDpr;
uniform float uEnergy;
uniform vec2 uPar;
uniform vec4 uMask; // cx, cy, semiancho, semialto del bloque de texto
varying vec3 vColor;
varying float vAlpha;
varying float vSize;

void main() {
  vec2 pos = position.xy + uPar * aP.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, position.z, 1.0);

  float twinkle = 1.0 - aT.y * (0.5 + 0.5 * sin(uTime * aT.x + aP.z));
  float inX = 1.0 - smoothstep(uMask.z * 0.55, uMask.z * 1.3, abs(pos.x - uMask.x));
  float inY = 1.0 - smoothstep(uMask.w * 0.55, uMask.w * 1.3, abs(pos.y - uMask.y));
  float dim = mix(1.0, 0.42, inX * inY);

  vColor = aColor;
  vAlpha = aP.w * twinkle * dim * (1.0 + uEnergy * 0.18);
  vSize = max(1.0, floor(aP.x * uDpr + 0.5));
  gl_PointSize = vSize;

  if (vAlpha < 0.015) {
    gl_Position = vec4(9.0, 9.0, 0.0, 1.0);
  }
}
`;

/** Píxel cuadrado con brazos en cruz para las estrellas más grandes. */
const POINT_SHAPE = /* glsl */ `
float starShape(vec2 coord, float size, float armAmount) {
  vec2 c = abs(floor(coord * size) - (size - 1.0) * 0.5);
  float m = max(c.x, c.y);
  float core = step(m, 0.5);
  float arms = 0.0;
  if (size >= 5.0) {
    float reach = size * 0.5;
    float horizontal = step(c.y, 0.5) * (1.0 - c.x / reach) * step(c.x, reach);
    float vertical = step(c.x, 0.5) * (1.0 - c.y / reach) * step(c.y, reach);
    arms = max(horizontal, vertical) * armAmount;
  }
  return max(core, arms);
}
`;

export const starFragment = /* glsl */ `
${POINT_SHAPE}
varying vec3 vColor;
varying float vAlpha;
varying float vSize;

void main() {
  float shape = starShape(gl_PointCoord, vSize, 0.95);
  float alpha = shape * vAlpha;
  alpha = floor(alpha * 5.0 + 0.5) / 5.0;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(vColor, min(alpha, 1.0));
}
`;

export const lineVertex = /* glsl */ `
attribute vec3 aSeg; // x: índice de arista, y: avance dentro de la arista, z: índice de constelación
uniform vec4 uReveal; // aristas dibujadas por constelación
uniform vec4 uGlow;   // intensidad activa por constelación
uniform vec3 uColor;
uniform float uTime;
varying vec3 vColor;
varying float vAlpha;
varying float vAcross;

float pick(vec4 v, float index) {
  if (index < 0.5) return v.x;
  if (index < 1.5) return v.y;
  if (index < 2.5) return v.z;
  return v.w;
}

void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float reveal = pick(uReveal, aSeg.z);
  float glow = pick(uGlow, aSeg.z);
  float along = aSeg.x + aSeg.y;

  float base = 0.13;
  float lit = step(along, reveal) * (0.24 + 0.5 * glow);
  float head = exp(-pow((reveal - along) * 9.0, 2.0)) * glow * 1.35;
  float pulse = 0.9 + 0.1 * sin(uTime * 1.1 + along * 1.7);

  vColor = uColor;
  vAlpha = (base + lit + head) * pulse;
  vAcross = position.z;
}
`;

export const lineFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vAcross;

void main() {
  float edge = 1.0 - smoothstep(0.45, 1.0, abs(vAcross));
  float alpha = vAlpha * edge;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(vColor, min(alpha, 1.0));
}
`;

export const nodeVertex = /* glsl */ `
attribute vec3 aP; // x: tamaño, y: orden dentro del trazado, z: constelación
uniform vec3 uColor;
uniform float uDpr;
uniform float uTime;
uniform vec2 uPar;
uniform vec4 uReveal;
uniform vec4 uGlow;
varying vec3 vColor;
varying float vAlpha;
varying float vSize;

float pick(vec4 v, float index) {
  if (index < 0.5) return v.x;
  if (index < 1.5) return v.y;
  if (index < 2.5) return v.z;
  return v.w;
}

void main() {
  vec2 pos = position.xy + uPar * 0.35;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 0.0, 1.0);

  float reveal = pick(uReveal, aP.z);
  float glow = pick(uGlow, aP.z);
  float reached = step(aP.y, reveal);
  float spark = exp(-max(0.0, reveal - aP.y) * 1.6) * reached;
  float pulse = 0.85 + 0.15 * sin(uTime * 1.6 + aP.y * 2.3);

  vColor = uColor;
  vAlpha = (0.34 + glow * (0.55 + 0.55 * spark)) * pulse;
  vSize = max(1.0, floor(aP.x * uDpr + 0.5));
  gl_PointSize = vSize;
}
`;

export const nodeFragment = /* glsl */ `
${POINT_SHAPE}
varying vec3 vColor;
varying float vAlpha;
varying float vSize;

void main() {
  float shape = starShape(gl_PointCoord, vSize, 0.95);
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float halo = exp(-d * d * 3.0) * 0.32;
  float alpha = (shape + halo) * vAlpha;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(vColor, min(alpha, 1.0));
}
`;

export const shotVertex = /* glsl */ `
attribute vec3 aHead;  // posición actual de la cabeza
attribute vec2 aDir;   // dirección normalizada
attribute float aLen;  // longitud de la cola
attribute float aWidth;
attribute float aAlpha;
attribute vec3 aColor;
varying vec2 vTrail;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 dir = normalize(aDir);
  vec2 normal = vec2(-dir.y, dir.x);
  float along = 0.5 - position.x;          // 0 en la cabeza, 1 en la cola
  float across = position.y * 2.0;
  float taper = 0.28 + 0.72 * along;

  vec2 pos = aHead.xy - dir * along * aLen + normal * across * aWidth * taper;
  vTrail = vec2(along, across);
  vColor = aColor;
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 0.0, 1.0);
}
`;

export const shotFragment = /* glsl */ `
varying vec2 vTrail;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float along = vTrail.x;
  float across = vTrail.y;
  // Cola en tramos planos y borde duro: una fugaz de píxeles, no un degradado.
  float tail = floor(exp(-along * 3.1) * 6.0) / 6.0 * step(along, 0.94);
  float body = step(abs(across), 0.72);
  float head = step(along, 0.12) * step(abs(across), 0.5) * 1.6;
  float alpha = (tail * body + head) * vAlpha;
  if (alpha < 0.02) discard;
  vec3 color = mix(vColor, vec3(1.0), head * 0.6);
  gl_FragColor = vec4(color, min(alpha, 1.0));
}
`;

export const particleVertex = /* glsl */ `
attribute vec3 aColor;
attribute vec4 aVel;   // vx, vy, resistencia, curvatura
attribute vec4 aState; // inicio, vida, tamaño, tipo
uniform float uTime;
uniform float uDpr;
uniform vec2 uPar;
varying vec3 vColor;
varying float vAlpha;
varying float vSize;
varying float vKind;

void main() {
  float tau = uTime - aState.x;
  gl_Position = vec4(9.0, 9.0, 0.0, 1.0);
  vAlpha = 0.0;
  vSize = 1.0;
  vKind = aState.w;
  vColor = aColor;
  if (tau < 0.0 || tau > aState.y) return;

  float u = tau / aState.y;
  float drag = max(aVel.z, 0.001);
  float travel = (1.0 - exp(-drag * tau)) / drag;
  vec2 pos = position.xy + aVel.xy * travel;
  pos += vec2(-aVel.y, aVel.x) * aVel.w * travel * travel;
  pos += uPar * position.z;

  float size = aState.z * uDpr;
  if (aState.w < 0.5) size *= (1.0 - u * 0.65);

  vSize = max(1.0, floor(size + 0.5));
  vAlpha = pow(1.0 - u, 1.6);
  gl_PointSize = vSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 0.0, 1.0);
}
`;

export const particleFragment = /* glsl */ `
${POINT_SHAPE}
varying vec3 vColor;
varying float vAlpha;
varying float vSize;
varying float vKind;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float alpha;
  if (vKind < 0.5) {
    alpha = starShape(gl_PointCoord, vSize, 0.55) + step(d, 0.9) * 0.3;
  } else {
    alpha = step(d, 0.72) * 0.9 + step(d, 0.42);
  }
  alpha *= vAlpha;
  alpha = floor(alpha * 6.0 + 0.5) / 6.0;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(vColor, min(alpha, 1.0));
}
`;

export const ringVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ringFragment = /* glsl */ `
varying vec2 vUv;
uniform vec3 uColor;
uniform float uProgress;
uniform float uWidth;
uniform float uAlpha;

void main() {
  float d = length(vUv - 0.5) * 2.0;
  // El radio avanza en pasos de píxel: el aro crece a saltos, como un sprite.
  float radius = floor(uProgress * 48.0 + 0.5) / 48.0;
  // Grosor mínimo de un píxel para que el aro no se corte en puntos.
  float width = max(uWidth * 0.5, fwidth(d) * 1.1);
  float ring = step(abs(d - radius), width);
  float inner = step(d, radius) * 0.05 * (1.0 - uProgress);
  float fade = 1.0 - smoothstep(0.5, 1.0, uProgress);
  float alpha = (ring + inner) * uAlpha * fade;
  alpha = floor(alpha * 8.0 + 0.5) / 8.0;
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(uColor, min(alpha, 1.0));
}
`;

export const coreVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const coreFragment = /* glsl */ `
varying vec2 vUv;
uniform vec3 uColor;
uniform vec3 uHot;
uniform float uBright;
uniform float uTime;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  // Distancia escalonada: el resplandor se dibuja en anillos planos.
  float d = floor(length(p) * 11.0) / 11.0;
  float angle = atan(p.y, p.x);
  float rays = pow(abs(cos(angle * 3.0 + uTime * 0.2)), 18.0) * 0.45
             + pow(abs(cos(angle * 6.0 + 0.7)), 32.0) * 0.3;
  float core = step(d, 0.28) * 1.6 + step(d, 0.1) * 0.6;
  float halo = step(d, 0.72) * 0.22 + step(d, 0.46) * 0.2;
  float spikes = rays * step(d, 0.8) * 0.95;
  float alpha = (core + halo + spikes) * uBright;
  alpha = floor(alpha * 6.0 + 0.5) / 6.0;
  if (alpha < 0.02) discard;
  vec3 color = mix(uColor, uHot, clamp(core * 0.6, 0.0, 1.0));
  gl_FragColor = vec4(color, min(alpha, 1.0));
}
`;

export const gradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uFlash: { value: 0 },
    uFlashCenter: { value: new Vector2(0.5, 0.5) },
    uTime: { value: 0 },
    uRes: { value: new Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    ${DITHER}
    uniform sampler2D tDiffuse;
    uniform float uFlash;
    uniform vec2 uFlashCenter;
    uniform float uTime;
    uniform vec2 uRes;
    varying vec2 vUv;

    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
      color *= 1.0 - smoothstep(0.45, 1.15, length(p)) * 0.32;
      float fd = length((vUv - uFlashCenter) * vec2(uRes.x / uRes.y, 1.0));
      float flash = uFlash * (0.16 + 0.84 * exp(-fd * fd * 4.0));
      color += vec3(1.0, 0.95, 0.86) * flash * 0.38;
      float grain = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453);
      color += (grain - 0.5) * 0.006;
      gl_FragColor = vec4(skyQuantize(color, 18.0, gl_FragCoord.xy), 1.0);
    }
  `,
};
