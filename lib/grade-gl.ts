import type { RasterCache } from "./composite"
import { cachedLut, filterById } from "./filters"
import { identityCurve } from "./finish"
import type { Lut } from "./lut"
import { SKIN_MID_KEEP_AT_100, type Recipe } from "./types"
import { WHITEN_CHROMA_MIX, WHITEN_LIFT } from "./whiten"

export const GRADE_VERTEX = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

export const GRADE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_src;
uniform sampler2D u_low;
uniform sampler2D u_blur;
uniform sampler2D u_skin;
uniform sampler2D u_body;
uniform sampler2D u_lut;
uniform vec2 u_size;
uniform float u_smooth;
uniform float u_texture;
uniform float u_even;
uniform float u_whiten;
uniform float u_has_tone;
uniform vec3 u_tone;
uniform float u_exposure;
uniform float u_contrast;
uniform float u_warmth;
uniform float u_saturation;
uniform float u_cr0;
uniform float u_cr1;
uniform float u_cr2;
uniform float u_cr3;
uniform float u_cr4;
uniform float u_cg0;
uniform float u_cg1;
uniform float u_cg2;
uniform float u_cg3;
uniform float u_cg4;
uniform float u_cb0;
uniform float u_cb1;
uniform float u_cb2;
uniform float u_cb3;
uniform float u_cb4;
uniform float u_filter;
uniform float u_f_contrast;
uniform float u_f_temp;
uniform float u_f_sat;
uniform float u_f_fade;
uniform float u_f_hue;
uniform float u_f_mono;
uniform float u_f_vignette;
uniform float u_f_grain;
uniform float u_f_split;
uniform float u_f_halation;
uniform float u_f_leak;
uniform float u_protect;
uniform float u_amount;
uniform float u_lut_size;
uniform sampler2D u_field;
uniform vec2 u_field_size;
uniform float u_stride;
uniform float u_warp;
in vec2 v_uv;
out vec4 o_color;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float knee(float value, float original) {
  float cap = original >= 0.97 ? 1.0 : 0.96 + original * 0.02;
  return clamp(value, 0.0, cap);
}

float curveOf(float value, float k0, float k1, float k2, float k3, float k4) {
  float x = clamp(value, 0.0, 1.0) * 4.0;
  float band = floor(min(3.0, x));
  float t = x - band;
  float a = k0;
  float b = k1;
  if (band > 0.5) { a = k1; b = k2; }
  if (band > 1.5) { a = k2; b = k3; }
  if (band > 2.5) { a = k3; b = k4; }
  return (a * (1.0 - t) + b * t) / 100.0;
}

vec3 lutAt(float r, float g, float b) {
  float size = max(u_lut_size, 1.0);
  vec2 uv = vec2((r + g * size + 0.5) / (size * size), (b + 0.5) / size);
  return texture(u_lut, uv).rgb;
}

vec3 lutSample(vec3 color) {
  float maxi = u_lut_size - 1.0;
  vec3 p = clamp(color, 0.0, 1.0) * maxi;
  vec3 i = min(floor(p), vec3(maxi - 1.0));
  vec3 f = p - i;
  vec3 c000 = lutAt(i.r, i.g, i.b);
  vec3 c100 = lutAt(i.r + 1.0, i.g, i.b);
  vec3 c010 = lutAt(i.r, i.g + 1.0, i.b);
  vec3 c110 = lutAt(i.r + 1.0, i.g + 1.0, i.b);
  vec3 c001 = lutAt(i.r, i.g, i.b + 1.0);
  vec3 c101 = lutAt(i.r + 1.0, i.g, i.b + 1.0);
  vec3 c011 = lutAt(i.r, i.g + 1.0, i.b + 1.0);
  vec3 c111 = lutAt(i.r + 1.0, i.g + 1.0, i.b + 1.0);
  vec3 c00 = mix(c000, c100, f.r);
  vec3 c01 = mix(c001, c101, f.r);
  vec3 c10 = mix(c010, c110, f.r);
  vec3 c11 = mix(c011, c111, f.r);
  return mix(mix(c00, c10, f.g), mix(c01, c11, f.g), f.b);
}

vec3 applyFilter(vec3 color, vec2 pixel) {
  float contrast = 1.0 + u_f_contrast / 100.0;
  vec3 c = (color - 0.5) * contrast + 0.5;
  c.r += (u_f_temp / 100.0) * 0.14;
  c.b -= (u_f_temp / 100.0) * 0.14;
  float y = luma(c);
  float sat = 1.0 + u_f_sat / 100.0;
  c = vec3(y) + (c - vec3(y)) * sat;
  float fade = (u_f_fade / 100.0) * 0.22;
  c += (1.0 - y) * fade;
  y = luma(c);
  if (u_f_split > 0.0) {
    float shadow = (1.0 - y) * (1.0 - y) * (u_f_split / 100.0);
    float high = y * y * (u_f_split / 100.0);
    c.r += (0.15 - c.r) * shadow * 0.35 + (0.72 - c.r) * high * 0.28;
    c.g += (0.38 - c.g) * shadow * 0.28 + (0.4 - c.g) * high * 0.22;
    c.b += (0.48 - c.b) * shadow * 0.4 + (0.22 - c.b) * high * 0.3;
  }
  if (u_f_hue != 0.0) {
    float rad = (u_f_hue / 50.0) * (3.14159265 / 6.0);
    float cy = luma(c);
    float dr = c.r - cy;
    float db = c.b - cy;
    float cs = cos(rad);
    float sn = sin(rad);
    c = vec3(clamp(cy + dr * cs - db * sn, 0.0, 1.0), cy, clamp(cy + dr * sn + db * cs, 0.0, 1.0));
  }
  if (u_f_mono > 0.0) {
    float gray = luma(c);
    float t = u_f_mono / 100.0;
    c += (vec3(gray) - c) * t;
  }
  if (u_f_vignette > 0.0) {
    vec2 d = pixel / max(u_size - 1.0, vec2(1.0)) - 0.5;
    float falloff = min(1.0, dot(d, d) / 0.32);
    float dark = falloff * (u_f_vignette / 100.0) * 0.55;
    c *= 1.0 - dark;
  }
  if (u_f_grain > 0.0) {
    float n = sin(pixel.x * 12.9898 + pixel.y * 78.233) * 43758.5453;
    n = (n - floor(n)) * 2.0 - 1.0;
    c += n * (u_f_grain / 100.0) * 0.08;
  }
  y = luma(c);
  if (u_f_halation > 0.0 && y > 0.62) c.r += (y - 0.62) * (u_f_halation / 100.0) * 0.45;
  if (u_f_leak > 0.0) {
    vec2 uv = pixel / max(u_size - 1.0, vec2(1.0));
    float glow = exp(-((uv.x - 0.08) * (uv.x - 0.08) + (uv.y - 0.12) * (uv.y - 0.12)) * 10.0) * (u_f_leak / 100.0);
    c.r += (0.95 - c.r) * glow;
    c.g += (0.45 - c.g) * glow * 0.7;
    c.b += (0.2 - c.b) * glow * 0.5;
  }
  return clamp(c, 0.0, 1.0);
}

vec2 warpPull(vec2 pixel) {
  vec2 grid = pixel / max(u_stride, 1.0);
  ivec2 size = ivec2(max(u_field_size, vec2(1.0)));
  ivec2 base = clamp(ivec2(floor(grid)), ivec2(0), size - ivec2(1));
  ivec2 next = clamp(base + ivec2(1), ivec2(0), size - ivec2(1));
  vec2 frac = clamp(grid - floor(grid), vec2(0.0), vec2(1.0));
  vec2 a = texelFetch(u_field, base, 0).rg;
  vec2 b = texelFetch(u_field, ivec2(next.x, base.y), 0).rg;
  vec2 c = texelFetch(u_field, ivec2(base.x, next.y), 0).rg;
  vec2 d = texelFetch(u_field, next, 0).rg;
  return mix(mix(a, b, frac.x), mix(c, d, frac.x), frac.y);
}

void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 pixel = uv * u_size;
  vec2 srcUv = u_warp > 0.5 ? (pixel + warpPull(pixel)) / u_size : uv;
  vec3 src = texture(u_src, srcUv).rgb;
  vec3 low = texture(u_low, uv).rgb;
  vec3 blur = texture(u_blur, uv).rgb;
  float skin = texture(u_skin, uv).r;
  float body = texture(u_body, uv).r;
  vec3 mid = blur - low;
  vec3 high = src - blur;
  vec3 color = src;
  if (skin > 0.0 && !(u_smooth == 0.0 && u_texture == 1.0)) {
    float midKeep = 1.0 - u_smooth * (1.0 - ${SKIN_MID_KEEP_AT_100.toFixed(2)});
    float highKeep = u_texture;
    vec3 full = low + mid * midKeep + high * highKeep;
    color = mix(src, full, skin);
  }
  float even = u_even * skin;
  if (even > 0.0) {
    float y = luma(color);
    float ly = luma(low);
    color = vec3(y) + (color - vec3(y)) * (1.0 - even) + (low - vec3(ly)) * even;
  }
  if (u_whiten > 0.0 && body > 0.0) {
    float strength = min(1.0, u_whiten);
    vec3 base = color - high;
    float y = luma(base);
    float bell = 4.0 * y * (1.0 - y);
    if (y > 0.72) bell *= max(0.0, 1.0 - (y - 0.72) / 0.28);
    float lift = strength * ${WHITEN_LIFT.toFixed(2)} * bell;
    vec3 lifted = base + vec3(lift);
    if (u_has_tone > 0.5) {
      float mixed = luma(lifted);
      float tone = luma(u_tone);
      float blend = strength * ${WHITEN_CHROMA_MIX.toFixed(2)};
      lifted = vec3(mixed) + (lifted - vec3(mixed)) * (1.0 - blend) + (u_tone - vec3(tone)) * blend;
    } else {
      float yellow = ((lifted.r + lifted.g) * 0.5 - lifted.b) * strength * 0.4;
      lifted.g -= yellow * 0.7;
      lifted.b += yellow * 0.5;
      lifted.r += yellow * 0.18;
      float y2 = luma(lifted);
      lifted = vec3(y2) + (lifted - vec3(y2)) * (1.0 - strength * 0.1);
    }
    lifted = vec3(knee(lifted.r, base.r), knee(lifted.g, base.g), knee(lifted.b, base.b));
    vec3 next = clamp(lifted + high, 0.0, 1.0);
    color = mix(color, next, body);
  }
  float exposure = exp2((u_exposure / 50.0) * 0.5);
  color *= exposure;
  float contrast = 1.0 + (u_contrast / 50.0) * 0.25;
  color = (color - 0.5) * contrast + 0.5;
  float warmth = (u_warmth / 50.0) * 0.06;
  color.r *= 1.0 + warmth;
  color.b *= 1.0 - warmth;
  float yLight = luma(color);
  float saturation = 1.0 + (u_saturation / 50.0) * 0.25;
  color = vec3(yLight) + (color - vec3(yLight)) * saturation;
  color = clamp(color, 0.0, 1.0);
  color.r = curveOf(color.r, u_cr0, u_cr1, u_cr2, u_cr3, u_cr4);
  color.g = curveOf(color.g, u_cg0, u_cg1, u_cg2, u_cg3, u_cg4);
  color.b = curveOf(color.b, u_cb0, u_cb1, u_cb2, u_cb3, u_cb4);
  if (u_filter > 0.5) {
    vec3 graded = applyFilter(color, pixel);
    if (u_lut_size >= 2.0) graded = lutSample(clamp(graded, 0.0, 1.0));
    float mixAmt = u_amount;
    if (u_protect > 0.5) mixAmt *= 1.0 - 0.68 * body;
    color = mix(color, graded, clamp(mixAmt, 0.0, 1.0));
  }
  o_color = vec4(clamp(color, 0.0, 1.0), texture(u_src, srcUv).a);
}
`

type GradeState = {
  program: WebGLProgram
  buffer: WebGLBuffer
  src: WebGLTexture
  low: WebGLTexture
  blur: WebGLTexture
  skin: WebGLTexture
  body: WebGLTexture
  lut: WebGLTexture
  field: WebGLTexture
  key: string
  srcKey: string
  lutKey: string
  skinRgba: Uint8Array
  bodyRgba: Uint8Array
}

export type GradeField = { cols: number; rows: number; data: Float32Array }

export type GradeSource = {
  rgba: Uint8ClampedArray
  width: number
  height: number
  field: GradeField | null
  stride: number
}

const states = new WeakMap<WebGL2RenderingContext, GradeState>()

export function gradeOnGpu(recipe: Recipe): boolean {
  if (recipe.backgroundBlur !== 0 || recipe.backgroundHex || recipe.backgroundClear || recipe.backgroundPhoto) return false
  if (recipe.border) return false
  if ((recipe.spots ?? []).length > 0) return false
  if ((recipe.stickers ?? []).length > 0 || (recipe.texts ?? []).length > 0) return false
  const finish = recipe.finish
  if (finish && (finish.hue !== 0 || finish.clarity !== 0 || finish.sharpen !== 0 || finish.vignette !== 0 || finish.grain !== 0 || finish.mono !== 0 || finish.lut || finish.cube)) return false
  if (finish?.bands && Object.values(finish.bands).some((band) => band.hue !== 0 || band.sat !== 0 || band.light !== 0)) return false
  if (recipe.faces.length > 1) {
    const first = recipe.faces[0]?.skin
    if (!first) return false
    for (const face of recipe.faces) {
      const skin = face.skin
      if (skin.smooth !== first.smooth || skin.texture !== first.texture || skin.even !== first.even || (skin.whiten ?? 0) !== (first.whiten ?? 0)) return false
    }
  }
  for (const face of recipe.faces) {
    const makeup = face.makeup
    if (makeup.lip.amount || makeup.blush.amount || makeup.shadow.amount || makeup.liner || makeup.brow || makeup.teeth || makeup.eyeBright) return false
  }
  return true
}

export function drawGrade(gl: WebGL2RenderingContext, raster: RasterCache, recipe: Recipe, width: number, height: number, source: GradeSource | null = null): boolean {
  if (!raster.lowBytes || !raster.blurBytes || !raster.skinBytes || !raster.bodyBytes) return false
  if (!source && !raster.srcBytes) return false
  const state = stateFor(gl)
  gl.viewport(0, 0, width, height)
  gl.useProgram(state.program)
  const srcKey = source ? `full:${source.width}x${source.height}:${stampBytes(source.rgba)}` : raster.key
  if (state.srcKey !== srcKey) {
    if (source) uploadRgba(gl, state.src, source.rgba, source.width, source.height)
    else if (raster.srcBytes) uploadRgba(gl, state.src, raster.srcBytes, width, height)
    state.srcKey = srcKey
  }
  if (state.key !== raster.key) {
    uploadRgba(gl, state.low, raster.lowBytes, raster.width, raster.height)
    uploadRgba(gl, state.blur, raster.blurBytes, raster.width, raster.height)
    state.skinRgba = expandMask(raster.skinBytes, state.skinRgba)
    state.bodyRgba = expandMask(raster.bodyBytes, state.bodyRgba)
    uploadRgba(gl, state.skin, state.skinRgba, raster.maskWidth, raster.maskHeight)
    uploadRgba(gl, state.body, state.bodyRgba, raster.maskWidth, raster.maskHeight)
    state.key = raster.key
  }
  if (source?.field) uploadField(gl, state.field, source.field)
  const filterId = recipe.filter?.id ?? ""
  const filter = filterId ? filterById(filterId) : null
  const lut = filter?.lut ? cachedLut(filter.lut) : null
  const lutKey = lut ? `${filter?.lut}:${lut.size}` : ""
  if (state.lutKey !== lutKey) {
    uploadLut(gl, state.lut, lut)
    state.lutKey = lutKey
  }
  const skin = recipe.faces[0]?.skin
  const curves = recipe.finish?.curves
  const red = curves?.r ?? identityCurve()
  const green = curves?.g ?? identityCurve()
  const blue = curves?.b ?? identityCurve()
  const locate = (name: string) => gl.getUniformLocation(state.program, name)
  gl.uniform1i(locate("u_src"), 0)
  gl.uniform1i(locate("u_low"), 1)
  gl.uniform1i(locate("u_blur"), 2)
  gl.uniform1i(locate("u_skin"), 3)
  gl.uniform1i(locate("u_body"), 4)
  gl.uniform1i(locate("u_lut"), 5)
  gl.uniform1i(locate("u_field"), 6)
  gl.uniform2f(locate("u_size"), width, height)
  gl.uniform1f(locate("u_warp"), source?.field ? 1 : 0)
  gl.uniform1f(locate("u_stride"), source?.stride ?? 1)
  gl.uniform2f(locate("u_field_size"), source?.field?.cols ?? 1, source?.field?.rows ?? 1)
  gl.uniform1f(locate("u_smooth"), (skin?.smooth ?? 0) / 100)
  gl.uniform1f(locate("u_texture"), (skin?.texture ?? 100) / 100)
  gl.uniform1f(locate("u_even"), (skin?.even ?? 0) / 100)
  gl.uniform1f(locate("u_whiten"), (skin?.whiten ?? 0) / 100)
  gl.uniform1f(locate("u_has_tone"), raster.tone ? 1 : 0)
  gl.uniform3f(locate("u_tone"), raster.tone?.r ?? 0, raster.tone?.g ?? 0, raster.tone?.b ?? 0)
  gl.uniform1f(locate("u_exposure"), recipe.light.exposure)
  gl.uniform1f(locate("u_contrast"), recipe.light.contrast)
  gl.uniform1f(locate("u_warmth"), recipe.light.warmth)
  gl.uniform1f(locate("u_saturation"), recipe.light.saturation)
  const knots = [red[0], red[1], red[2], red[3], red[4], green[0], green[1], green[2], green[3], green[4], blue[0], blue[1], blue[2], blue[3], blue[4]]
  const names = ["u_cr0", "u_cr1", "u_cr2", "u_cr3", "u_cr4", "u_cg0", "u_cg1", "u_cg2", "u_cg3", "u_cg4", "u_cb0", "u_cb1", "u_cb2", "u_cb3", "u_cb4"]
  names.forEach((name, index) => gl.uniform1f(locate(name), knots[index] ?? 0))
  gl.uniform1f(locate("u_filter"), filter ? 1 : 0)
  gl.uniform1f(locate("u_f_contrast"), filter?.contrast ?? 0)
  gl.uniform1f(locate("u_f_temp"), filter?.temp ?? 0)
  gl.uniform1f(locate("u_f_sat"), filter?.sat ?? 0)
  gl.uniform1f(locate("u_f_fade"), filter?.fade ?? 0)
  gl.uniform1f(locate("u_f_hue"), filter?.hue ?? 0)
  gl.uniform1f(locate("u_f_mono"), filter?.mono ?? 0)
  gl.uniform1f(locate("u_f_vignette"), filter?.vignette ?? 0)
  gl.uniform1f(locate("u_f_grain"), filter?.grain ?? 0)
  gl.uniform1f(locate("u_f_split"), filter?.split ?? 0)
  gl.uniform1f(locate("u_f_halation"), filter?.halation ?? 0)
  gl.uniform1f(locate("u_f_leak"), filter?.leak ?? 0)
  gl.uniform1f(locate("u_protect"), filter?.protectSkin ? 1 : 0)
  gl.uniform1f(locate("u_amount"), Math.min(1, (recipe.filter?.amount ?? 0) / 100))
  gl.uniform1f(locate("u_lut_size"), lut?.size ?? 0)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, state.src)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, state.low)
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, state.blur)
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D, state.skin)
  gl.activeTexture(gl.TEXTURE4)
  gl.bindTexture(gl.TEXTURE_2D, state.body)
  gl.activeTexture(gl.TEXTURE5)
  gl.bindTexture(gl.TEXTURE_2D, state.lut)
  gl.activeTexture(gl.TEXTURE6)
  gl.bindTexture(gl.TEXTURE_2D, state.field)
  gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer)
  const position = gl.getAttribLocation(state.program, "a_pos")
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  return true
}

function stateFor(gl: WebGL2RenderingContext): GradeState {
  const existing = states.get(gl)
  if (existing) return existing
  const program = gl.createProgram()
  if (!program) throw new Error("วาดไฟล์ไม่ได้")
  const vertex = compile(gl, gl.VERTEX_SHADER, GRADE_VERTEX)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, GRADE_FRAGMENT)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "วาดไฟล์ไม่ได้")
  const buffer = gl.createBuffer()
  if (!buffer) throw new Error("วาดไฟล์ไม่ได้")
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const state = {
    program,
    buffer,
    src: texture(gl),
    low: texture(gl),
    blur: texture(gl),
    skin: texture(gl),
    body: texture(gl),
    lut: texture(gl),
    field: texture(gl),
    key: "",
    srcKey: "",
    lutKey: "",
    skinRgba: new Uint8Array(0),
    bodyRgba: new Uint8Array(0),
  }
  states.set(gl, state)
  gl.bindTexture(gl.TEXTURE_2D, state.field)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  return state
}

function texture(gl: WebGL2RenderingContext): WebGLTexture {
  const handle = gl.createTexture()
  if (!handle) throw new Error("วาดไฟล์ไม่ได้")
  gl.bindTexture(gl.TEXTURE_2D, handle)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return handle
}

function uploadField(gl: WebGL2RenderingContext, handle: WebGLTexture, field: GradeField): void {
  const packed = new Float32Array(field.cols * field.rows * 4)
  for (let i = 0; i < field.cols * field.rows; i++) {
    packed[i * 4] = field.data[i * 2] ?? 0
    packed[i * 4 + 1] = field.data[i * 2 + 1] ?? 0
  }
  gl.bindTexture(gl.TEXTURE_2D, handle)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, field.cols, field.rows, 0, gl.RGBA, gl.FLOAT, packed)
}

function stampBytes(data: Uint8ClampedArray): number {
  let hash = data.length
  const step = Math.max(1, Math.floor(data.length / 24))
  for (let i = 0; i < data.length; i += step) hash = (Math.imul(hash, 33) + (data[i] ?? 0)) | 0
  return hash
}

function uploadRgba(gl: WebGL2RenderingContext, handle: WebGLTexture, pixels: ArrayBufferView, width: number, height: number): void {
  gl.bindTexture(gl.TEXTURE_2D, handle)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
}

function uploadLut(gl: WebGL2RenderingContext, handle: WebGLTexture, lut: Lut | null): void {
  gl.bindTexture(gl.TEXTURE_2D, handle)
  if (!lut) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
    return
  }
  const width = lut.size * lut.size
  const height = lut.size
  const rgba = new Uint8Array(width * height * 4)
  for (let b = 0; b < lut.size; b++) {
    for (let g = 0; g < lut.size; g++) {
      for (let r = 0; r < lut.size; r++) {
        const from = (b * lut.size * lut.size + g * lut.size + r) * 3
        const x = r + g * lut.size
        const at = (b * width + x) * 4
        rgba[at] = Math.round(Math.min(1, Math.max(0, lut.data[from] ?? 0)) * 255)
        rgba[at + 1] = Math.round(Math.min(1, Math.max(0, lut.data[from + 1] ?? 0)) * 255)
        rgba[at + 2] = Math.round(Math.min(1, Math.max(0, lut.data[from + 2] ?? 0)) * 255)
        rgba[at + 3] = 255
      }
    }
  }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
}

function expandMask(mask: Uint8Array, reuse: Uint8Array): Uint8Array {
  const out = reuse.length === mask.length * 4 ? reuse : new Uint8Array(mask.length * 4)
  for (let i = 0; i < mask.length; i++) {
    out[i * 4] = mask[i] ?? 0
    out[i * 4 + 1] = 0
    out[i * 4 + 2] = 0
    out[i * 4 + 3] = 255
  }
  return out
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error("วาดไฟล์ไม่ได้")
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "วาดไฟล์ไม่ได้"
    gl.deleteShader(shader)
    throw new Error(log)
  }
  return shader
}
