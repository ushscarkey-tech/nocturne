const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The cloth cut out of each photograph: both curtains side by side in one picture, measured in the photograph's pixels. */
const CLOTH = {
  p: { w: 105, top: 203, h: 1053, W: 900, swing: 0.8 },
  d: { w: 340, top: 0, h: 1150, W: 2400, swing: 1 },
};
type Size = keyof typeof CLOTH;

/** Points down the hem of each curtain. */
const N = 14;
const ACROSS = 28;
const DOWN = 52;

const VERT = `#version 300 es
in vec2 p;                       // across from the outer edge (0..1), down from the rod (0..1)
uniform float uHem[${N}], uTime, uStir, uSide, uW;
uniform vec4 uBox;               // where the cloth hangs, in clip space: outer edge, top, width, height
out vec2 uv; out float shade;
float hem(float y){              // a smooth line through the points
  float f=clamp(y,0.,1.)*float(${N - 1}); int i=int(min(floor(f),float(${N - 2}))); float t=f-float(i);
  float a=uHem[max(i-1,0)], b=uHem[i], c=uHem[i+1], d=uHem[min(i+2,${N - 1})];
  return b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a)));
}
void main(){
  float pull=hem(p.y);
  // the pleats open and close together as the edge moves; none of them moves quite alike
  float across=p.x*(1.+pull/uW);
  float ph=p.x*21.-uTime*1.3+p.y*3.2+uSide*2.;
  float loose=smoothstep(.04,1.,p.y)*uStir;
  across+=sin(ph)*.011*loose+sin(ph*.43+1.7)*.016*loose;
  shade=1.+clamp(-pull/uW,-.5,.5)*.22+cos(ph)*.10*loose;
  float down=p.y-abs(pull)/uW*.012*p.x*p.y;
  gl_Position=vec4(uBox.x+uSide*across*uBox.z, uBox.y-down*uBox.w, 0., 1.);
  uv=vec2(uSide>0.?p.x*.5:1.-p.x*.5, p.y);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 uv; in float shade; uniform sampler2D uCloth; uniform float uSide; out vec4 c;
void main(){ if(uSide>0.?uv.x>.5:uv.x<.5) discard; vec4 t=texture(uCloth,uv); c=vec4(t.rgb*shade,t.a); }`;

interface Hang {
  /** How far each point of the free edge has moved, in the photograph's pixels; right is positive. */
  x: Float32Array;
  v: Float32Array;
  held: { row: number; to: number } | null;
}
const hang = (): Hang => ({ x: new Float32Array(N), v: new Float32Array(N), held: null });

/**
 * The curtains at the window. They hang from the rod as a chain of weights:
 * the train pulling away, braking and running over joints swings them, a
 * draught stirs them, and a hand can take hold. One canvas for the whole app.
 */
class Curtains {
  canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private cloth: Partial<Record<Size, WebGLTexture>> = {};
  private sides = [hang(), hang()];
  private size: Size = "d";
  private place = { x: 0, y: 0, k: 1, dpr: 1 };
  private time = 0;
  private stir = 0.35;
  private joint = 1.5;
  private count = 0;

  /** Null when this browser can't draw them: the photograph that includes them is used instead. */
  attach(host: HTMLElement): (() => void) | null {
    if (!this.canvas) this.init();
    const c = this.canvas;
    if (!c) return null;
    host.appendChild(c);
    return () => {
      if (c.parentElement === host) host.removeChild(c);
    };
  }

  /** The element's size, and where the photograph lies in it. */
  fit(W: number, H: number, size: Size, x: number, y: number, k: number) {
    const c = this.canvas;
    if (!c) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const cloth = CLOTH[size];
    // Only as tall as the cloth: nothing is drawn below it.
    const h = Math.min(H, Math.max(1, y + (cloth.top + cloth.h * 1.03) * k));
    c.style.height = `${h}px`;
    const w = Math.round(W * dpr);
    const tall = Math.round(h * dpr);
    if (c.width !== w || c.height !== tall) {
      c.width = w;
      c.height = tall;
    }
    this.size = size;
    this.place = { x, y, k, dpr };
    this.load(size);
    this.draw();
  }


  step(dt: number, speed: number, accel: number) {
    if (!this.canvas?.isConnected) return;
    this.time += dt;
    const go = speed / 13;
    const t = this.time;
    const s = CLOTH[this.size].swing;
    // A rail joint every so often, quicker the faster we go.
    this.joint -= dt * go;
    let knock = 0;
    if (this.joint < 0) {
      this.joint = 1.6 + Math.random() * 2.6;
      knock = (Math.random() < 0.5 ? -1 : 1) * (26 + Math.random() * 40) * s;
    }
    const roll = (Math.sin(t * 0.83) * 34 + Math.sin(t * 1.71 + 1) * 20 + Math.sin(t * 2.9 + 2) * 9) * go;
    const draught = Math.sin(t * 0.47) * Math.sin(t * 0.31 + 1) * 11;
    let moving = 0;
    this.sides.forEach((c, side) => {
      const sub = 3;
      const h = Math.min(dt, 0.05) / sub;
      for (let q = 0; q < sub; q++) {
        for (let i = 1; i < N; i++) {
          const y = i / (N - 1);
          const up = c.x[i - 1] - c.x[i];
          const down = i < N - 1 ? c.x[i + 1] - c.x[i] : 0;
          let f = up * 150 + down * 120 - c.x[i] * 2.4;
          f += (roll + draught * (side ? 0.7 : 1) - accel * 210) * s * (0.25 + 0.75 * y);
          f -= c.v[i] * (c.held ? 7 : 2.3);
          if (c.held) {
            const near = Math.exp(-(((i - c.held.row) / 2.2) ** 2));
            f += (c.held.to - c.x[i]) * 260 * near;
          }
          c.v[i] += f * h;
          if (q === 0) c.v[i] += knock * y * (side ? 0.8 : 1);
          c.x[i] += c.v[i] * h;
        }
      }
      // Cloth folds up only so far, and the rod holds it.
      const w = CLOTH[this.size].w;
      for (let i = 1; i < N; i++) {
        const open = side ? -c.x[i] : c.x[i];
        const kept = Math.max(-0.34 * w, Math.min(1.15 * w, open));
        if (kept !== open) {
          c.x[i] = side ? -kept : kept;
          c.v[i] *= 0.4;
        }
        moving += Math.abs(c.v[i]);
      }
    });
    const want = Math.min(1.5, 0.3 + 0.35 * go + moving / (N * 90 * s));
    this.stir += (want - this.stir) * Math.min(1, dt * 1.6);
    // At rest every third drawing will do.
    this.count++;
    if (go > 0.02 || want > 0.5 || this.count % 3 === 0) this.draw();
  }

  /** A hand on the cloth, in the element's pixels; `dx` is how far it has come since it took hold. */
  hold(side: 0 | 1, y: number, dx: number) {
    const { y: top, k } = this.place;
    const c = CLOTH[this.size];
    const row = Math.min(N - 1, Math.max(1.5, ((y - top) / k - c.top) / c.h * (N - 1)));
    const at = this.sides[side];
    at.held = { row, to: dx / k };
  }

  release() {
    for (const c of this.sides) c.held = null;
  }

  /** Brushed in passing. */
  brush(side: 0 | 1, y: number, dx: number) {
    const { y: top, k } = this.place;
    const c = CLOTH[this.size];
    const row = ((y - top) / k - c.top) / c.h * (N - 1);
    const s = this.sides[side];
    const push = Math.max(-90, Math.min(90, (dx / k) * 2.2));
    for (let i = 1; i < N; i++) s.v[i] += push * Math.exp(-(((i - row) / 2.6) ** 2));
  }

  private draw() {
    const gl = this.gl;
    const c = this.canvas;
    const tex = this.cloth[this.size];
    if (!gl || !c || !tex || !c.width || gl.isContextLost()) return;
    const cloth = CLOTH[this.size];
    const { x, y, k, dpr } = this.place;
    gl.viewport(0, 0, c.width, c.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1f(this.u.uTime, this.time);
    gl.uniform1f(this.u.uStir, this.stir);
    gl.uniform1f(this.u.uW, cloth.w);
    const cx = (px: number) => ((px * dpr) / c.width) * 2 - 1;
    const cy = (px: number) => 1 - ((px * dpr) / c.height) * 2;
    this.sides.forEach((s, i) => {
      const hem = i ? s.x.map((v) => -v) : s.x;
      const outer = i ? x + cloth.W * k : x;
      gl.uniform1f(this.u.uSide, i ? -1 : 1);
      gl.uniform1fv(this.u["uHem[0]"], hem);
      gl.uniform4f(this.u.uBox, cx(outer), cy(y + cloth.top * k), (cloth.w * k * dpr * 2) / c.width, (cloth.h * k * dpr * 2) / c.height);
      gl.drawElements(gl.TRIANGLES, ACROSS * DOWN * 6, gl.UNSIGNED_SHORT, 0);
    });
  }

  private init() {
    const c = document.createElement("canvas");
    c.className = "absolute left-0 top-0 w-full opacity-0 transition-opacity duration-500";
    c.setAttribute("aria-hidden", "true");
    const gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "low-power" });
    if (!gl) return;
    const build = () => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(p));
        return false;
      }
      gl.useProgram(p);
      const at: number[] = [];
      const order: number[] = [];
      for (let j = 0; j <= DOWN; j++) for (let i = 0; i <= ACROSS; i++) at.push(i / ACROSS, j / DOWN);
      for (let j = 0; j < DOWN; j++)
        for (let i = 0; i < ACROSS; i++) {
          const a = j * (ACROSS + 1) + i;
          order.push(a, a + 1, a + ACROSS + 1, a + 1, a + ACROSS + 2, a + ACROSS + 1);
        }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(at), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(p, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["uHem[0]", "uTime", "uStir", "uSide", "uW", "uBox"]) this.u[n] = gl.getUniformLocation(p, n);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.cloth = {};
      return true;
    };
    if (!build()) return;
    c.addEventListener("webglcontextlost", (e) => e.preventDefault());
    c.addEventListener("webglcontextrestored", () => {
      build();
      this.load(this.size);
    });
    this.gl = gl;
    this.canvas = c;
  }

  private load(size: Size) {
    const gl = this.gl!;
    if (this.cloth[size]) return;
    const img = new Image();
    img.decoding = "async";
    img.src = `${BASE}/scene/cloth_${size}.webp`;
    img
      .decode()
      .then(() => {
        if (this.cloth[size] || gl.isContextLost()) return;
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.cloth[size] = t;
        this.draw();
        if (this.canvas) this.canvas.style.opacity = "1";
      })
      .catch(() => {});
  }
}

/** How wide the cloth hangs on screen, for the hand that reaches for it. */
export const clothWidth = (size: Size, k: number) => CLOTH[size].w * k;
export const curtains = new Curtains();
