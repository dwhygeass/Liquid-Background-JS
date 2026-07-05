const canvas = document.getElementById('liquid-bg');
const gl = canvas.getContext('webgl', {
  antialias: true,
  alpha: false,
  premultipliedAlpha: false,
  powerPreference: 'low-power',
});

if (!gl) {
  document.body.style.background =
    'radial-gradient(circle at 50% 45%, #57f5d3, #0f2d72 42%, #030405 100%)';
  throw new Error('WebGL is not supported');
}

const vertexSource = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentSource = `
precision highp float;
uniform vec2 resolution;
uniform float time;

#define t time

mat2 m(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float map(vec3 p) {
  p.xz *= m(t * 0.4);
  p.xy *= m(t * 0.3);
  vec3 q = p * 2.0 + t;
  return length(p + vec3(sin(t * 0.7))) * log(length(p) + 1.0)
       + sin(q.x + sin(q.z + sin(q.y))) * 0.5 - 1.0;
}

void main(void) {
  vec2 uv = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
  uv *= 0.44;

  vec3 color = vec3(0.0);
  float d = 2.5;

  for (int i = 0; i <= 5; i++) {
    vec3 p = vec3(0.0, 0.0, 5.0) + normalize(vec3(uv, -1.0)) * d;
    float rz = map(p);
    float f = clamp((rz - map(p + 0.1)) * 0.5, -0.1, 1.0);
    vec3 base = vec3(0.1, 0.3, 0.4) + vec3(5.0, 2.5, 3.0) * f;

    color = color * base + smoothstep(2.5, 0.0, rz) * 0.7 * base;
    d += min(rz, 1.0);
  }

  float dist = distance(gl_FragCoord.xy, resolution * 0.5);
  float radius = min(resolution.x, resolution.y) * 0.5;
  float dim = smoothstep(radius * 0.3, radius * 0.5, dist);
  color = mix(color * 0.3, color, dim);

  gl_FragColor = vec4(color, 1.0);
}
`;

function createShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message || 'Shader compile error');
  }

  return shader;
}

const vertexShader = createShader(gl.VERTEX_SHADER, vertexSource);
const fragmentShader = createShader(gl.FRAGMENT_SHADER, fragmentSource);
const program = gl.createProgram();

gl.attachShader(program, vertexShader);
gl.attachShader(program, fragmentShader);
gl.linkProgram(program);

if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
  throw new Error(gl.getProgramInfoLog(program) || 'Program link error');
}

gl.useProgram(program);

const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(
  gl.ARRAY_BUFFER,
  new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, -1, 1, 1, 1]),
  gl.STATIC_DRAW,
);

const positionLocation = gl.getAttribLocation(program, 'position');
gl.enableVertexAttribArray(positionLocation);
gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

const resolutionLocation = gl.getUniformLocation(program, 'resolution');
const timeLocation = gl.getUniformLocation(program, 'time');

const maxDpr = 1.5;
const loopDuration = 12.0;
const fps = 120;
const minFrameTime = 1000 / fps;
const start = performance.now();
let lastFrame = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.max(1, Math.round(canvas.clientHeight * dpr));

  if (canvas.width === width && canvas.height === height) return;

  canvas.width = width;
  canvas.height = height;
  gl.viewport(0, 0, width, height);
  gl.uniform2f(resolutionLocation, width, height);
}

function draw(now) {
  requestAnimationFrame(draw);
  if (document.hidden) return;
  if (now - lastFrame < minFrameTime) return;

  lastFrame = now;
  resize();
  gl.uniform1f(timeLocation, ((now - start) / 1000) % loopDuration);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

resize();
gl.uniform1f(timeLocation, 2.4);
gl.drawArrays(gl.TRIANGLES, 0, 6);

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gl.uniform1f(timeLocation, 2.4);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
} else {
  requestAnimationFrame(draw);
}

window.addEventListener('resize', resize);
