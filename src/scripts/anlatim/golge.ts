// Tek üçgenle ekranı kaplayan WebGL2 gölgelendiricisi: derler, değerleri adıyla yazar.
export interface Golge { gl: WebGL2RenderingContext; f1(ad: string, v: number): void; f2(ad: string, a: number, b: number): void; f4(ad: string, a: number, b: number, c: number, d: number): void; i1(ad: string, v: number): void; v4(ad: string, v: Float32Array): void; m3(ad: string, v: Float32Array): void; ciz(w: number, h: number): void; birak(): void }
const KOSE = '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
export function golgeKur(tuval: HTMLCanvasElement, kod: string): Golge | null {
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return null;
  const p = gl.createProgram()!, derle = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; };
  derle(gl.VERTEX_SHADER, KOSE); const fs = derle(gl.FRAGMENT_SHADER, kod); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('Gölgelendirici:', gl.getShaderInfoLog(fs), gl.getProgramInfoLog(p)); return null; }
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const yer = new Map<string, WebGLUniformLocation | null>(), U = (n: string) => { if (!yer.has(n)) yer.set(n, gl.getUniformLocation(p, n)); return yer.get(n)!; };
  return {
    gl, f1: (n, v) => gl.uniform1f(U(n), v), f2: (n, x, y) => gl.uniform2f(U(n), x, y), f4: (n, x, y, z, w) => gl.uniform4f(U(n), x, y, z, w), i1: (n, v) => gl.uniform1i(U(n), v), v4: (n, v) => gl.uniform4fv(U(n), v), m3: (n, v) => gl.uniformMatrix3fv(U(n), false, v),
    ciz(w, h) { if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; } gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    birak() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
