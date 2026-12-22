import type { Box } from "@/core/glass/crop";

/*
 * A pane of glass drawn over an image we own. The shader bends the image near
 * the rim like a thick lens, splits its colors slightly there, and catches the
 * light on the edge. CSS cannot do this on Safari: `backdrop-filter` blurs what
 * is behind but does not displace it.
 */

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec2 pane;        // size of the pane, CSS pixels
uniform float density;    // device pixels per CSS pixel
uniform float radius;
uniform vec4 crop;        // where the whole image is, relative to the pane
uniform float texels;     // image pixels per CSS pixel
uniform vec2 light;       // direction the light comes from
uniform vec2 touch;
uniform float press;      // 0 at rest, 1 under the finger
out vec4 color;

const float RIM = 26.0;   // how far the curved edge reaches inside
const float BEND = 46.0;  // how far the rim looks inwards
const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float distanceToEdge(vec2 p) {
  vec2 q = abs(p - pane * 0.5) - pane * 0.5 + radius;
  return radius - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
}

vec3 look(vec2 p, float lod) {
  return textureLod(image, (p - crop.xy) / crop.zw, lod).rgb;
}

// Soft sample: a small spiral over a smaller copy of the image hides its pixels.
vec3 frosted(vec2 p, float blur) {
  float lod = max(log2(blur * texels), 0.0);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 20; i++) {
    float turn = float(i) * 2.39996;
    sum += look(p + vec2(cos(turn), sin(turn)) * blur * sqrt((float(i) + 0.5) / 20.0), lod);
  }
  return sum / 20.0;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, pane.y * density - gl_FragCoord.y) / density;
  float inside = distanceToEdge(p);
  float alpha = clamp(inside * density + 0.5, 0.0, 1.0);
  if (alpha <= 0.0) { color = vec4(0.0); return; }

  vec2 step = vec2(0.5, 0.0);
  vec2 inward = vec2(distanceToEdge(p + step.xy) - distanceToEdge(p - step.xy), distanceToEdge(p + step.yx) - distanceToEdge(p - step.yx));
  inward /= max(length(inward), 0.001);

  // Slope of a quarter-round edge: flat in the middle, steep at the rim.
  float rim = clamp(1.0 - inside / RIM, 0.0, 1.0);
  float slope = 1.0 - sqrt(max(1.0 - rim * rim, 0.0));
  vec2 bend = inward * slope * BEND;

  // The finger presses a dimple that magnifies what is under it.
  vec2 toTouch = touch - p;
  float dimple = press * exp(-dot(toTouch, toTouch) / 3600.0);
  bend += toTouch * dimple * 0.45;

  float blur = mix(9.0, 1.0, rim);
  vec3 seen;
  if (rim > 0.0) {
    seen = vec3(frosted(p + bend * 0.92, blur).r, frosted(p + bend, blur).g, frosted(p + bend * 1.08, blur).b);
  } else {
    seen = frosted(p + bend, blur);
  }

  // Bright art is dimmed and dark art is left alone, so light text always reads.
  float around = dot(frosted(p + bend, 34.0), LUMA);
  vec3 glass = seen * min(1.0, 0.34 / max(around, 0.001));
  glass *= min(1.0, 0.40 / max(dot(glass, LUMA), 0.001));
  glass = mix(vec3(dot(glass, LUMA)), glass, 1.6) + dimple * 0.05;

  // The rim keeps more of the image's own light, and shines where it faces the light or is opposite to it.
  glass = mix(glass, seen, smoothstep(0.55, 1.0, rim) * 0.6);
  float facing = dot(inward, light);
  float shine = pow(abs(facing), 3.0) * (facing < 0.0 ? 1.0 : 0.6);
  float line = smoothstep(2.0, 0.4, inside);
  glass += line * (0.12 + 0.75 * shine) + smoothstep(9.0, 0.0, inside) * 0.10 * shine;

  color = vec4(clamp(glass, 0.0, 1.0) * alpha, alpha);
}`;

export interface GlassView {
  /** Size of the pane, in CSS pixels. */
  width: number;
  height: number;
  radius: number;
  /** Where the whole image lies, relative to the pane. */
  image: Box;
  /** Angle the light comes from, in radians. */
  light: number;
  touch: { x: number; y: number };
  press: number;
}

export interface GlassPane {
  draw(view: GlassView): void;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** @returns `null` when the device cannot draw it; the caller then keeps its plain look. */
export function createGlassPane(canvas: HTMLCanvasElement, image: HTMLImageElement): GlassPane | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl || gl.isContextLost()) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  // One triangle that covers the canvas.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Past its border the image is mirrored, so the rim never shows a smear.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    pane: at("pane"),
    density: at("density"),
    radius: at("radius"),
    crop: at("crop"),
    texels: at("texels"),
    light: at("light"),
    touch: at("touch"),
    press: at("press"),
  };

  return {
    draw({ width, height, radius, image: box, light, touch, press }) {
      if (gl.isContextLost() || width === 0 || height === 0) return;
      const density = Math.min(window.devicePixelRatio || 1, 3);
      const pixelWidth = Math.round(width * density);
      const pixelHeight = Math.round(height * density);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      gl.useProgram(program);
      gl.uniform2f(uniforms.pane, width, height);
      gl.uniform1f(uniforms.density, density);
      gl.uniform1f(uniforms.radius, radius);
      gl.uniform4f(uniforms.crop, box.x, box.y, box.width, box.height);
      gl.uniform1f(uniforms.texels, image.naturalWidth / box.width);
      gl.uniform2f(uniforms.light, Math.cos(light), Math.sin(light));
      gl.uniform2f(uniforms.touch, touch.x, touch.y);
      gl.uniform1f(uniforms.press, press);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
    },
  };
}
