const SPAN = 1024

export const PREVIEW_VERTEX = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

export const PREVIEW_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform sampler2D u_field;
uniform vec2 u_source_size;
uniform vec2 u_field_size;
in vec2 v_uv;
out vec4 o_color;

float decode(vec2 channel) {
  float q = channel.x * 255.0 * 256.0 + channel.y * 255.0;
  return (q / 65535.0 - 0.5) * 1024.0;
}

vec2 fieldAt(ivec2 cell) {
  ivec2 clamped = clamp(cell, ivec2(0), ivec2(u_field_size) - ivec2(1));
  vec4 packed = texelFetch(u_field, clamped, 0);
  return vec2(decode(packed.rg), decode(packed.ba));
}

void main() {
  vec2 pixel = vec2(v_uv.x, 1.0 - v_uv.y) * u_source_size;
  vec2 grid = pixel / u_source_size * u_field_size - 0.5;
  vec2 base = floor(grid);
  vec2 fraction = grid - base;
  vec2 a = fieldAt(ivec2(base));
  vec2 b = fieldAt(ivec2(base) + ivec2(1, 0));
  vec2 c = fieldAt(ivec2(base) + ivec2(0, 1));
  vec2 d = fieldAt(ivec2(base) + ivec2(1, 1));
  vec2 pull = mix(mix(a, b, fraction.x), mix(c, d, fraction.x), fraction.y);
  o_color = texture(u_source, (pixel + pull) / u_source_size);
}
`

export function quantize(value: number): number {
  const norm = Math.min(1, Math.max(0, value / SPAN + 0.5))
  return Math.round(norm * 65535)
}

export function dequantize(quantized: number): number {
  return (quantized / 65535 - 0.5) * SPAN
}

export function packField(field: { cols: number; rows: number; data: Float32Array }): Uint8Array {
  const packed = new Uint8Array(field.cols * field.rows * 4)
  for (let i = 0; i < field.cols * field.rows; i++) {
    writeChannel(packed, i * 4, field.data[i * 2] ?? 0)
    writeChannel(packed, i * 4 + 2, field.data[i * 2 + 1] ?? 0)
  }
  return packed
}

function writeChannel(out: Uint8Array, offset: number, value: number) {
  const quantized = quantize(value)
  out[offset] = quantized >> 8
  out[offset + 1] = quantized & 255
}

type PreviewProgram = {
  program: WebGLProgram
  source: WebGLTexture
  field: WebGLTexture
  buffer: WebGLBuffer
}

const programs = new WeakMap<WebGL2RenderingContext, PreviewProgram>()

export function drawPreview(
  gl: WebGL2RenderingContext,
  source: TexImageSource,
  field: { cols: number; rows: number; data: Float32Array },
  width: number,
  height: number,
): void {
  const preview = programFor(gl)
  gl.viewport(0, 0, width, height)
  gl.useProgram(preview.program)
  gl.bindBuffer(gl.ARRAY_BUFFER, preview.buffer)
  const position = gl.getAttribLocation(preview.program, "a_pos")
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, preview.source)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, preview.field)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, field.cols, field.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, packField(field))
  gl.uniform1i(gl.getUniformLocation(preview.program, "u_source"), 0)
  gl.uniform1i(gl.getUniformLocation(preview.program, "u_field"), 1)
  gl.uniform2f(gl.getUniformLocation(preview.program, "u_source_size"), width, height)
  gl.uniform2f(gl.getUniformLocation(preview.program, "u_field_size"), field.cols, field.rows)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

function programFor(gl: WebGL2RenderingContext): PreviewProgram {
  const existing = programs.get(gl)
  if (existing) return existing
  const program = gl.createProgram()
  if (!program) throw new Error("วาดไฟล์ไม่ได้")
  const vertex = compile(gl, gl.VERTEX_SHADER, PREVIEW_VERTEX)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, PREVIEW_FRAGMENT)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "วาดไฟล์ไม่ได้")
  const buffer = gl.createBuffer()
  if (!buffer) throw new Error("วาดไฟล์ไม่ได้")
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const source = texture(gl)
  const field = texture(gl)
  const preview = { program, source, field, buffer }
  programs.set(gl, preview)
  return preview
}

function texture(gl: WebGL2RenderingContext): WebGLTexture {
  const handle = gl.createTexture()
  if (!handle) throw new Error("วาดไฟล์ไม่ได้")
  gl.bindTexture(gl.TEXTURE_2D, handle)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return handle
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
