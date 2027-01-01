import { PATH } from "./path";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export type Kind = "d" | "p";
/** Photographs along the way, from the platform to the window. */
export const FRAMES = 28;
export const frameSrc = (kind: Kind, i: number) => `${BASE}/landing/way/${kind}_${String(i).padStart(2, "0")}.webp`;

/** How each photograph's depths are laid out in depth_<kind>.webp: one point per grid corner, tiles row by row. */
const GRID = { d: { w: 385, h: 241, cols: 6 }, p: { w: 193, h: 417, cols: 10 } };
/** What is kept when the screen is wider than the photograph, 0 top to 1 bottom: as the seat's own photograph is hung. */
const ANCHOR = { d: 0.55, p: 0 };
/** Photographs kept unpacked around where you stand, and the few always kept so a fast scroll has something to show. */
const KEEP = 8;
const ALWAYS = [0, 9, 18, 27];

// A photograph stood up in space by its depths, then seen from a little further along.
const VERT = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 at;
uniform sampler2D uDepth; uniform ivec2 uTile, uGrid; uniform vec3 uFrom, uTo, uCover; uniform float uNear;
uniform mat3 uTurn; uniform vec3 uMove;
out vec3 ray; out float deep; out float brink;
float away(ivec2 p){
  vec2 t=texelFetch(uDepth,uTile+clamp(p,ivec2(0),uGrid-1),0).rg;
  return 1./max(.004,(t.r*65280.+t.g*255.)/65535.*uNear);
}
void main(){
  ivec2 p=ivec2(at+.5);
  float z=away(p);
  // How sharply the depth breaks here: a bend is no break, so each side is weighed against the other.
  float l=log(away(p+ivec2(-1,0))),r=log(away(p+ivec2(1,0))),u=log(away(p+ivec2(0,-1))),n=log(away(p+ivec2(0,1))),o=log(z);
  brink=max(abs(l+r-2.*o),abs(u+n-2.*o));
  // The photograph is thrown back along its own rays; a plain coordinate would bend wherever the depth does.
  vec2 uv=at/vec2(uGrid-1);
  ray=vec3(uv,1.)*z;
  vec3 q=uTurn*(vec3(uFrom.x*(2.*uv.x-1.),uFrom.z+uFrom.y*(1.-2.*uv.y),-1.)*z)+uMove;
  deep=log(z);
  float d=-q.z;
  gl_Position=vec4(q.x/uTo.x*uCover.x,(q.y-uTo.z*d)/uTo.y*uCover.y+uCover.z*d,(1.-.1/max(d,.01))*d,d);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 ray; in float deep; in float brink; uniform sampler2D uPhoto; out vec4 c;
void main(){
  vec2 uv=ray.xy/ray.z;
  // Where the sheet is stretched from a near thing to a far one, trust the other photograph.
  float torn=smoothstep(.02,.09,fwidth(deep));
  vec2 e=smoothstep(vec2(0.),vec2(.02),min(uv,1.-uv));
  // Never down to nothing: eight bits would round it away, and at a photograph its own edges must stand.
  c=vec4(texture(uPhoto,uv).rgb,max(.024,mix(1.,.02,torn)*mix(1.,.06,smoothstep(.05,.2,brink))*mix(.02,1.,e.x*e.y)));
}`;
const FULL = `#version 300 es
out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0.,1.); }`;
const MIX = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uA,uB; uniform float uK; out vec4 c;
void main(){ vec4 a=texture(uA,uv),b=texture(uB,uv); float p=a.a*(1.-uK)+1e-6,q=b.a*uK+1e-6; c=vec4((a.rgb*p+b.rgb*q)/(p+q),1.); }`;

/** Place, turn, and the lens: half the picture's width and height a metre away, and how far it is raised. */
type View = readonly number[];
/** The eye at any point of the walk: a smooth line through where the photographs were taken. */
function eye(cams: readonly View[], x: number): number[] {
  const i = Math.min(FRAMES - 2, Math.max(0, Math.floor(x)));
  const t = x - i;
  const [a, b, c, d] = [cams[Math.max(0, i - 1)], cams[i], cams[i + 1], cams[Math.min(FRAMES - 1, i + 2)]];
  const v = b.map((_, k) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))));
  const n = Math.hypot(v[3], v[4], v[5], v[6]);
  for (let k = 3; k < 7; k++) v[k] /= n;
  return v;
}
/** Camera to world, row by row. */
function turn([, , , x, y, z, w]: readonly number[]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
}

/**
 * The walk as one unbroken movement. Twenty-eight path-traced photographs, each
 * with its depths: the view between two of them is both, stood up in space
 * and seen from where you are, so nothing jumps from one to the next.
 */
export class Stage {
  private gl: WebGL2RenderingContext;
  private sheet: WebGLProgram;
  private mix: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private um: Record<string, WebGLUniformLocation | null> = {};
  private vao: WebGLVertexArrayObject | null = null;
  private count = 0;
  private depth: WebGLTexture | null = null;
  private photos = new Map<number, WebGLTexture>();
  private files: (Blob | undefined)[] = [];
  private opening = new Set<number>();
  private ready: [number, ImageBitmap][] = [];
  private sides: { fb: WebGLFramebuffer; tex: WebGLTexture; z: WebGLRenderbuffer }[] = [];
  private dead = false;
  private x = 0;
  /** How many photographs ahead of you to unpack first, when it is known which way you go. */
  lead = 0;

  static open(canvas: HTMLCanvasElement, kind: Kind, wake: () => void): Stage | null {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl || typeof createImageBitmap !== "function") return null;
    try {
      return new Stage(canvas, gl, kind, wake);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    private kind: Kind,
    private wake: () => void,
  ) {
    this.gl = gl;
    this.sheet = this.program(VERT, FRAG);
    this.mix = this.program(FULL, MIX);
    for (const n of ["uDepth", "uTile", "uGrid", "uFrom", "uTo", "uCover", "uNear", "uTurn", "uMove", "uPhoto"]) this.u[n] = gl.getUniformLocation(this.sheet, n);
    for (const n of ["uA", "uB", "uK"]) this.um[n] = gl.getUniformLocation(this.mix, n);
    const { w, h } = GRID[kind];
    const at = new Float32Array(w * h * 2);
    for (let j = 0, k = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        at[k++] = i;
        at[k++] = j;
      }
    const order = new Uint32Array((w - 1) * (h - 1) * 6);
    for (let j = 0, k = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const a = j * w + i;
        order.set([a, a + w, a + 1, a + 1, a + w, a + w + 1], k);
        k += 6;
      }
    this.count = order.length;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.sheet, "at");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.sides = [0, 1].map(() => ({ fb: gl.createFramebuffer()!, tex: gl.createTexture()!, z: gl.createRenderbuffer()! }));
    void this.fetchAll();
  }

  /** A few along the way first, then the ones between, so the whole way is there early. */
  private async fetchAll() {
    const bytes = async (src: string) => {
      const r = await fetch(src);
      if (!r.ok) throw new Error(src);
      return r.blob();
    };
    const plain: ImageBitmapOptions = { premultiplyAlpha: "none", colorSpaceConversion: "none" };
    const depth = bytes(`${BASE}/landing/way/depth_${this.kind}.webp`).then((b) => createImageBitmap(b, plain));
    const order = [...ALWAYS];
    for (let i = 0; i < FRAMES; i++) if (!order.includes(i)) order.push(i);
    const next = async (): Promise<void> => {
      const i = order.shift();
      if (i === undefined || this.dead) return;
      try {
        this.files[i] = await bytes(frameSrc(this.kind, i));
        this.wake();
      } catch {
        /* a missing photograph: its neighbours stand in */
      }
      return next();
    };
    const all = [next(), next(), next(), next()];
    try {
      const map = await depth;
      if (this.dead) return;
      this.depth = this.texture(map, this.gl.NEAREST);
      map.close();
      this.wake();
    } catch {
      /* without depths there is only the first photograph underneath */
    }
    await Promise.all(all);
  }

  private texture(img: ImageBitmap, filter: number) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    this.smooth(filter);
    return t;
  }

  private smooth(filter: number) {
    const gl = this.gl;
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filter);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  }

  /** Unpacks the photographs nearest to where you are, one on to the card per drawing. True while there is more to come. */
  private tend() {
    const near = (i: number) => Math.abs(i - this.x - this.lead);
    const done = this.ready.sort((a, b) => near(b[0]) - near(a[0])).pop();
    if (done) {
      const [i, img] = done;
      this.photos.set(i, this.texture(img, this.gl.LINEAR));
      img.close();
      this.opening.delete(i);
      if (this.photos.size > KEEP + ALWAYS.length) {
        const far = [...this.photos.keys()].filter((k) => !ALWAYS.includes(k)).sort((a, b) => near(b) - near(a))[0];
        this.gl.deleteTexture(this.photos.get(far)!);
        this.photos.delete(far);
      }
    }
    const want = this.files
      .map((_, i) => i)
      .filter((i) => this.files[i] && !this.photos.has(i) && !this.opening.has(i) && (ALWAYS.includes(i) || near(i) < KEEP / 2 - 0.5))
      .sort((a, b) => near(a) - near(b));
    while (want.length && this.opening.size < 3) {
      const i = want.shift()!;
      this.opening.add(i);
      createImageBitmap(this.files[i]!, { premultiplyAlpha: "none", colorSpaceConversion: "none" }).then(
        (img) => {
          if (this.dead) return img.close();
          this.ready.push([i, img]);
          this.wake();
        },
        () => {
          this.opening.delete(i);
          this.files[i] = undefined;
        },
      );
    }
    return this.ready.length > 0;
  }

  /** Whether the view at photograph `i` can be drawn as it should be. */
  has(i: number) {
    return !!this.depth && this.photos.has(i);
  }

  /** Whether everything between two photographs has arrived. */
  fetched(from: number, to: number) {
    if (!this.depth) return false;
    for (let i = from; i <= to; i++) if (!this.files[i]) return false;
    return true;
  }

  resize(w: number, h: number) {
    const gl = this.gl;
    this.canvas.width = w;
    this.canvas.height = h;
    gl.activeTexture(gl.TEXTURE0);
    for (const s of this.sides) {
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.smooth(gl.LINEAR);
      gl.bindRenderbuffer(gl.RENDERBUFFER, s.z);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, s.z);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** The view `at` (0 to 1) of the way. True while photographs are still being put up. */
  draw(at: number): boolean {
    const gl = this.gl;
    if (this.dead || gl.isContextLost()) return false;
    this.x = at * (FRAMES - 1);
    const more = this.tend();
    if (!this.depth || !this.photos.size || !this.canvas.width) return more;
    let a = -1;
    let b = -1;
    for (const i of this.photos.keys()) {
      if (i <= this.x && (a < 0 || i > a)) a = i;
      if (i >= this.x && (b < 0 || i < b)) b = i;
    }
    if (a < 0) a = b;
    if (b < 0) b = a;
    const t = a === b ? 0 : (this.x - a) / (b - a);
    const k = t * t * (3 - 2 * t);
    const { w, h, cols } = GRID[this.kind];
    const { near, cams } = PATH[this.kind];
    const W = this.canvas.width;
    const H = this.canvas.height;
    const me = eye(cams, this.x);
    const fill = W / H / (me[7] / me[8]);
    const hung = 1 - 2 * ANCHOR[this.kind];
    const R = turn(me);

    gl.viewport(0, 0, W, H);
    gl.useProgram(this.sheet);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.u.uDepth, 1);
    gl.uniform1i(this.u.uPhoto, 0);
    gl.uniform2i(this.u.uGrid, w, h);
    gl.uniform3f(this.u.uTo, me[7], me[8], me[9]);
    gl.uniform3f(this.u.uCover, fill > 1 ? 1 : 1 / fill, fill > 1 ? fill : 1, fill > 1 ? (1 - fill) * hung : 0);
    gl.uniform1f(this.u.uNear, near);
    gl.clearColor(0, 0, 0, 0);
    [a, b].forEach((i, n) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sides[n].fb);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const from = cams[i];
      const Q = turn(from);
      const d = [from[0] - me[0], from[1] - me[1], from[2] - me[2]];
      // world to the eye now, after the photograph's camera to world; column by column
      const m: number[] = [];
      for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m.push(R[0][r] * Q[0][c] + R[1][r] * Q[1][c] + R[2][r] * Q[2][c]);
      gl.uniformMatrix3fv(this.u.uTurn, false, m);
      gl.uniform3f(this.u.uMove, R[0][0] * d[0] + R[1][0] * d[1] + R[2][0] * d[2], R[0][1] * d[0] + R[1][1] * d[1] + R[2][1] * d[2], R[0][2] * d[0] + R[1][2] * d[1] + R[2][2] * d[2]);
      gl.uniform3f(this.u.uFrom, from[7], from[8], from[9]);
      gl.uniform2i(this.u.uTile, (i % cols) * w, Math.floor(i / cols) * h);
      gl.bindTexture(gl.TEXTURE_2D, this.photos.get(i)!);
      gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.mix);
    this.sides.forEach((s, n) => {
      gl.activeTexture(gl.TEXTURE0 + n);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
    });
    gl.uniform1i(this.um.uA, 0);
    gl.uniform1i(this.um.uB, 1);
    gl.uniform1f(this.um.uK, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    return more;
  }

  close() {
    this.dead = true;
    for (const [, img] of this.ready) img.close();
    const gl = this.gl;
    for (const t of this.photos.values()) gl.deleteTexture(t);
    gl.deleteTexture(this.depth);
    for (const s of this.sides) {
      gl.deleteTexture(s.tex);
      gl.deleteRenderbuffer(s.z);
      gl.deleteFramebuffer(s.fb);
    }
    this.photos.clear();
  }

  private program(vs: string, fs: string) {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return p;
  }
}
