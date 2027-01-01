import type { Locale } from "@/core/types";
import type { Writing } from "./glass";
import { FRAG, VERT } from "./shader";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export interface Weather {
  rain: number;
  moon: number;
  tunnel: number;
}

const CRUISE = 13; // m/s as it feels from the seat, not a speedometer
const ACCEL = 0.78;
const BRAKE = 95; // metres
/** A platform reaches this far before and after the seat. */
const BEFORE = 30;
const AFTER = 44;

/** A fingertip's hand, per language. Nanum Pen writes every clock, and steps in for Korean titles in the other languages. */
const PEN = '"Nanum Pen Script"';
const HANDS: Record<Locale, { files: string[]; face: string }> = {
  ko: { files: ["nanum-pen-script"], face: PEN },
  en: { files: ["nanum-pen-script"], face: PEN },
  ja: { files: ["nanum-pen-script", "klee-one"], face: `"Klee One", ${PEN}` },
  zh: { files: ["nanum-pen-script", "long-cang"], face: `"Long Cang", ${PEN}` },
};
const CLOCK = /^[\d:.\s]+$/;
/** The same little unevenness for the same letter in the same place, every time. */
const jitter = (n: number) => {
  const x = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

type Uniforms = Record<string, WebGLUniformLocation | null>;

/**
 * One pane for the whole app. The canvas outlives the screens that show it,
 * so stepping from the home screen into a ride never cuts the view.
 */
class WindowEngine {
  canvas: HTMLCanvasElement | null = null;
  failed = false;
  private gl: WebGL2RenderingContext | null = null;
  private u: Uniforms = {};
  private tex: Record<string, WebGLTexture> = {};
  private loaded = new Set<string>();
  private raf = 0;
  private last = 0;
  private time = 20;
  private dist = 0;
  private speed = 0;
  private running = false;
  private brakeTo: number | null = null;
  private plat: [number, number, number, number] = [-BEFORE, AFTER, -1e6, -1e6];
  private fog = 1;
  private fogTo = 1;
  private breath = 0;
  private breathTo = 0;
  private w: Weather = { rain: 1, moon: 0, tunnel: 0 };
  private wTo: Weather = { rain: 1, moon: 0, tunnel: 0 };
  /** What is written on the mist, how much of it the finger has written yet, and the runs of water under it. */
  private words: Writing = { big: "", small: "" };
  private locale: Locale | null = null;
  private face = HANDS.ko.face;
  private ready = "";
  private text: HTMLCanvasElement | null = null;
  private wrote = 1;
  /** Where the writing ends and water starts to run, in pixels of the text canvas. */
  private drip = 0;
  private ghost = 0;
  private drips: { x: number; len: number; max: number; v: number; w: number }[] = [];
  private strokes: HTMLCanvasElement | null = null;
  private mask: HTMLCanvasElement | null = null;
  private maskDirty = true;
  private stroked = 0;
  /** Always at the screen's own rate: for pages that are looked at, not studied by. */
  smooth = false;
  private livelyTill = 0;
  private quality = 1;
  private slow = false;
  private gaps: number[] = [];
  private full = [0, 0];
  /** How hard the engine is pulling, and the breath before it does. */
  private pull = 0;
  private wait = 0;
  private reduced = false;
  private users = 0;

  /** Called after every step: the curtains move with the train. */
  onStep: ((dt: number, speed: number, accel: number) => void) | null = null;

  /** Put the pane into an element; the element decides where it is and how big. */
  attach(host: HTMLElement, reduced: boolean) {
    this.reduced = reduced;
    if (!this.canvas) this.init();
    if (this.canvas) {
      host.appendChild(this.canvas);
      this.users++;
      this.start();
    }
    return () => {
      this.users--;
      if (this.canvas?.parentElement === host) host.removeChild(this.canvas);
      if (this.users <= 0) this.stop();
    };
  }

  resize(cssW: number, cssH: number) {
    if (!this.canvas || !this.gl || cssW < 2 || cssH < 2) return;
    const k = Math.min(window.devicePixelRatio || 1, cssW > 900 ? 1.25 : 1.75);
    const W = Math.round(cssW * k);
    const H = Math.round(cssH * k);
    if (this.full[0] === W && this.full[1] === H) return;
    this.full = [W, H];
    this.size();
    for (const c of [this.text, this.strokes, this.mask]) {
      if (!c) continue;
      c.width = Math.min(900, Math.round(W * 1.2));
      c.height = Math.round((c.width * H) / W);
    }
    this.ghost = 1;
    this.ghostStep();
    this.draw();
  }

  /**
   * Words wiped into the mist by a fingertip. A new line is written out from
   * left to right; a clock that only ticks has its old figure mist over.
   */
  write(words: Writing, locale: Locale) {
    const hand = locale !== this.locale;
    if (!hand && words.big === this.words.big && words.small === this.words.small) return;
    const fresh = hand || words.small !== this.words.small || !this.words.big;
    this.words = words;
    if (hand) {
      this.locale = locale;
      this.face = HANDS[locale].face;
      HANDS[locale].files.forEach((f) => this.fetchHand(f));
    } else this.loadLetters();
    this.ghost = fresh ? 20 : 8;
    if (fresh) {
      this.wrote = this.reduced ? 1 : 0;
      this.seedDrips();
    }
    this.kick();
  }

  private fetchHand(file: string) {
    const href = `${BASE}/fonts/hand/${file}.css`;
    if (document.querySelector(`link[href="${href}"]`)) return this.loadLetters();
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => {
      this.ready = "";
      this.loadLetters();
    };
    document.head.append(link);
  }

  /** The letters come in small files: once the ones needed are here, write again. */
  private loadLetters() {
    const text = this.words.big + this.words.small;
    if (!text) return;
    void Promise.allSettled([document.fonts.load(`40px ${this.face}`, text), document.fonts.load(`40px ${PEN}`, text)]).then(() => {
      // The same letters as before: nothing new to draw.
      if (this.words.big + this.words.small !== text || this.ready === text + this.face) return;
      this.ready = text + this.face;
      this.ghost = Math.max(this.ghost, 10);
      this.kick();
    });
  }

  /** The face for a line: clocks are always in the same hand. */
  private hand = (text: string) => (CLOCK.test(text) ? PEN : this.face);

  /** `n` thirtieths of a second of the old letters misting over. */
  private ghostStep(n = 1) {
    this.ghost = Math.max(0, this.ghost - n);
    const c = this.text;
    const g = c?.getContext("2d");
    if (!c || !g || !c.width) return;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = this.ghost <= 0 ? "#000" : `rgba(0,0,0,${1 - 0.7 ** n})`;
    g.fillRect(0, 0, c.width, c.height);
    const { big, small } = this.words;
    const W = c.width;
    const H = c.height;
    g.textBaseline = "middle";
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = g.fillStyle = "#fff";
    if (big) {
      // A hand sets narrower than type, so it can be larger.
      g.font = `100px ${this.hand(big)}`;
      const tall = H > W * 0.8;
      const px = Math.min((W * (CLOCK.test(big) ? 74 : 84)) / Math.max(1, g.measureText(big).width), H * 0.46, W * 0.5);
      const mid = H * (tall ? 0.46 : 0.41);
      this.line(g, big, px, W / 2, mid, 0.034, Math.min(1, this.wrote / 0.62), -1.2);
      this.drip = mid + px * 0.3;
      if (small) {
        const s = tall ? Math.max(W * 0.125, Math.min(px * 0.34, W * 0.075)) : Math.min(px * 0.38, W * 0.06);
        g.font = `${s}px ${this.face}`;
        // Two lines at most; what is longer is cut short, as on any label.
        const fits = (t: string) => g.measureText(t).width <= W * 0.86;
        const lines = [""];
        for (const word of small.split(" ")) {
          const last = lines[lines.length - 1];
          if (!last || fits(`${last} ${word}`)) lines[lines.length - 1] = last ? `${last} ${word}` : word;
          else lines.push(word);
        }
        if (lines.length > 2) lines.splice(1, lines.length, lines.slice(1).join(" "));
        lines.forEach((t, i) => {
          let cut = t;
          while (cut.length > 1 && !fits(cut)) cut = `${cut.slice(0, -2)}…`;
          const y = mid + px * (tall ? 0.42 : 0.36) + s * (0.72 + i * 1.02);
          this.line(g, cut, s, W / 2 + W * 0.01, y, 0.032, Math.min(1, Math.max(0, (this.wrote - 0.55 - i * 0.2) / (0.45 - i * 0.2))), -0.8);
          this.drip = y + s * 0.3;
        });
      }
    }
    this.maskDirty = true;
  }

  /** One line by hand, `k` of it written, a little uphill. Figures keep to even columns so a ticking clock stands still. */
  private line(g: CanvasRenderingContext2D, text: string, px: number, x: number, y: number, finger: number, k: number, tilt: number) {
    if (k <= 0) return;
    g.font = `${px}px ${this.hand(text)}`;
    g.lineWidth = px * finger;
    g.textAlign = "center";
    const cell = Math.max(...[..."0123456789"].map((d) => g.measureText(d).width)) * 0.98;
    const clock = CLOCK.test(text);
    const parts = [...text].map((ch) => ({ ch, w: clock && /\d/.test(ch) ? cell : g.measureText(ch).width }));
    const wide = parts.reduce((a, p) => a + p.w, 0);
    g.save();
    g.translate(x, y);
    g.rotate((tilt * Math.PI) / 180);
    if (k < 1) {
      g.beginPath();
      g.rect(-wide / 2 - px, -px, px + wide * k, px * 2);
      g.clip();
    }
    let at = -wide / 2;
    parts.forEach((p, i) => {
      const n = i * 7 + p.ch.charCodeAt(0);
      g.save();
      g.translate(at + p.w / 2, jitter(n) * px * 0.05);
      g.rotate(jitter(n + 1) * 0.07);
      const z = 1 + jitter(n + 2) * 0.07;
      g.scale(z, z);
      // the finger presses harder here and there
      g.lineWidth = px * finger * (1 + jitter(n + 3) * 0.5);
      g.strokeText(p.ch, 0, 0);
      g.fillText(p.ch, 0, 0);
      g.restore();
      at += p.w;
    });
    g.restore();
  }

  /** Water gathered by the finger runs down from under the writing. */
  private seedDrips() {
    this.drips = [];
    if (this.reduced || !this.words.big) return;
    for (let i = 0; i < 3; i++)
      this.drips.push({ x: 0.5 + (Math.random() - 0.5) * 0.5, len: -Math.random() * 0.09, max: 0.04 + Math.random() * 0.2, v: 0.007 + Math.random() * 0.016, w: 0.0035 + Math.random() * 0.003 });
  }

  setFog(v: number, now = false) {
    this.fogTo = v;
    if (now || this.reduced) this.fog = v;
    this.kick();
  }

  /** 0: the whole pane is misted. 1: only where someone breathed on it to write. */
  setBreath(v: number) {
    this.breathTo = v;
    if (this.reduced) this.breath = v;
    this.kick();
  }

  setWeather(w: Partial<Weather>, now = false) {
    this.wTo = { ...this.wTo, ...w };
    if (now || this.reduced) this.w = { ...this.wTo };
    this.kick();
  }

  /** A fingertip on the pane, in 0..1 of its width and height. */
  touch(x0: number, y0: number, x1: number, y1: number) {
    const c = this.strokes;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    this.lively();
    g.strokeStyle = "#fff";
    g.lineCap = "round";
    g.lineWidth = c.width * 0.05;
    g.filter = `blur(${c.width * 0.004}px)`;
    g.beginPath();
    g.moveTo(x0 * c.width, y0 * c.height);
    g.lineTo(x1 * c.width, y1 * c.height + 0.01);
    g.stroke();
    this.stroked = this.time;
    this.maskDirty = true;
    this.kick();
  }

  /** Standing at a platform, as if it had always been there. */
  stand() {
    if (this.brakeTo !== null || (this.running && this.speed > 0.5)) return;
    this.running = false;
    this.speed = 0;
    this.dist = 0;
    this.plat = [-BEFORE, AFTER, -1e6, -1e6];
    this.kick();
  }

  /** Away from the platform. `already` skips the slow start (opening a ride under way). */
  run(already = false) {
    this.brakeTo = null;
    if (this.running) return;
    this.running = true;
    this.pull = 0;
    this.wait = this.speed < 0.1 ? 0.7 : 0;
    if (already && this.speed < CRUISE * 0.5) {
      this.speed = this.reduced ? 0 : CRUISE;
      this.dist = 400 + (Date.now() / 1000) % 4000;
      this.plat = [-1e6, -1e6, -1e6, -1e6];
    }
    this.kick();
  }

  /** Paused out on the line: roll to a stand wherever we are. */
  hold() {
    if (this.brakeTo !== null) return;
    this.running = false;
    this.kick();
  }

  /** Brake into the next platform and stand there. */
  arrive() {
    if (this.brakeTo !== null) return;
    if (!this.running) return this.stand();
    this.running = false;
    if (this.speed < 1 || this.reduced) {
      this.speed = 0;
      this.dist = 0;
      this.plat = [-BEFORE, AFTER, -1e6, -1e6];
      return;
    }
    this.brakeTo = this.dist + BRAKE;
    this.plat = [this.plat[0], this.plat[1], this.brakeTo - AFTER, this.brakeTo + BEFORE + 20];
  }

  /** Draws are only scheduled while something is on screen. */
  private kick() {
    if (this.reduced && this.canvas?.isConnected) requestAnimationFrame(() => this.settle());
  }

  private settle() {
    while (this.ghost > 0) this.ghostStep();
    this.onStep?.(0, 0, 0);
    this.draw();
  }

  private start() {
    if (this.raf || this.reduced) {
      if (this.reduced) this.settle();
      return;
    }
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      if (document.hidden) {
        this.last = now;
        return;
      }
      const gap = now - this.last;
      // Studying for hours, thirty pictures a second is plenty and half the
      // heat. While someone is watching or has a hand on it, as many as the
      // screen shows, up to sixty or so.
      const lively = this.smooth || now < this.livelyTill;
      if (gap < (lively && !this.slow ? 11 : 31)) return;
      const dt = Math.min(0.1, gap / 1000);
      this.last = now;
      this.pace(gap, lively);
      this.step(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Draws smaller when the machine can't keep up, and only then less often. */
  private pace(gap: number, lively: boolean) {
    // A pause (another tab, a page still loading) says nothing about speed.
    if (gap > 400) return;
    this.gaps.push(gap);
    if (this.gaps.length < 24) return;
    const typical = this.gaps.sort((a, b) => a - b)[12];
    this.gaps = [];
    if (typical < (lively && !this.slow ? 21 : 42)) return;
    if (this.quality > 0.5) {
      this.quality = Math.max(0.5, this.quality * 0.8);
      this.size();
    } else this.slow = true;
  }

  /** A hand on the glass or the cloth: move at full rate for a while. */
  lively() {
    this.livelyTill = performance.now() + 5000;
  }

  private size() {
    const c = this.canvas;
    if (!c) return;
    c.width = Math.round(this.full[0] * this.quality);
    c.height = Math.round(this.full[1] * this.quality);
  }

  private stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private step(dt: number) {
    this.time += dt;
    const was = this.speed;
    const ease = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, dt * k);
    this.fog = ease(this.fog, this.fogTo, 0.9);
    this.breath = ease(this.breath, this.breathTo, 0.45);
    for (const k of ["rain", "moon", "tunnel"] as const) this.w[k] = ease(this.w[k], this.wTo[k], 0.7);
    if (this.brakeTo !== null) {
      const left = this.brakeTo - this.dist;
      if (left < 0.02) {
        this.dist = 0;
        this.speed = 0;
        this.brakeTo = null;
        this.plat = [-AFTER, BEFORE + 20, -1e6, -1e6];
      } else {
        // Even braking, let go over the last metres so it comes to rest without a jolt.
        this.speed = Math.min(this.speed, Math.sqrt((left * CRUISE * CRUISE) / BRAKE), 0.04 + left * 0.55);
      }
    } else if (this.running) {
      // The couplings take up, the pull builds over a few seconds, and eases off as the train gets into its stride.
      if (this.wait > 0) this.wait -= dt;
      else {
        this.pull += (ACCEL * Math.min(1, (CRUISE - this.speed) / 6) - this.pull) * Math.min(1, dt * 0.5);
        this.speed = Math.min(CRUISE, this.speed + dt * this.pull);
      }
    } else if (this.speed > 0) {
      this.speed = Math.max(0, this.speed - dt * (0.6 + this.speed * 0.35));
    }
    this.dist += this.speed * dt;
    this.onStep?.(dt, this.speed, dt > 0 ? (this.speed - was) / dt : 0);
    if (this.wrote < 1) {
      this.wrote = Math.min(1, this.wrote + dt / 1.9);
      this.ghost = Math.max(this.ghost, 2);
    }
    if (this.ghost > 0) this.ghostStep(Math.max(1, Math.round(dt * 30)));
    if (this.wrote === 1) {
      const beat = Math.floor(this.time * 12) !== Math.floor((this.time - dt) * 12);
      for (const d of this.drips)
        if (d.len < d.max) {
          d.len = Math.min(d.max, d.len + d.v * dt);
          if (beat) this.maskDirty = true;
        }
    }
    if (this.stroked && Math.floor(this.time * 2) !== Math.floor((this.time - dt) * 2)) {
      const g = this.strokes!.getContext("2d")!;
      g.filter = "none";
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = "rgba(0,0,0,0.035)";
      g.fillRect(0, 0, this.strokes!.width, this.strokes!.height);
      g.globalCompositeOperation = "source-over";
      if (this.time - this.stroked > 45) {
        g.clearRect(0, 0, this.strokes!.width, this.strokes!.height);
        this.stroked = 0;
      }
      this.maskDirty = true;
    }
  }

  private composeMask() {
    const m = this.mask;
    const g = m?.getContext("2d");
    if (!m || !g || !this.strokes || !this.text) return;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, m.width, m.height);
    g.drawImage(this.text, 0, 0);
    g.globalCompositeOperation = "lighter";
    g.drawImage(this.strokes, 0, 0);
    g.strokeStyle = g.fillStyle = "#fff";
    g.lineCap = "round";
    for (const d of this.drips) {
      if (d.len < 0.004) continue;
      // It wanders as it runs, thins behind itself, and gathers in a bead.
      const r = d.w * m.width;
      const px = (l: number) => (d.x + 0.006 * Math.sin(l * 46 + d.x * 90) + 0.003 * Math.sin(l * 131 + d.x * 30)) * m.width;
      const py = (l: number) => this.drip + l * m.height;
      for (let l = 0; l < d.len; l += 0.006) {
        g.lineWidth = r * (0.55 + 0.45 * (l / d.len) + 0.25 * Math.sin(l * 170 + d.x * 50));
        g.beginPath();
        g.moveTo(px(l), py(l));
        g.lineTo(px(Math.min(d.len, l + 0.006)), py(Math.min(d.len, l + 0.006)));
        g.stroke();
      }
      g.beginPath();
      g.ellipse(px(d.len), py(d.len), r * 0.85, r * 1.25, 0, 0, 7);
      g.fill();
    }
  }

  private draw() {
    const gl = this.gl;
    const c = this.canvas;
    if (!gl || !c || !c.width || gl.isContextLost()) return;
    if (this.maskDirty && this.mask) {
      this.composeMask();
      gl.activeTexture(gl.TEXTURE0 + 5);
      gl.bindTexture(gl.TEXTURE_2D, this.tex.mask);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mask);
      this.maskDirty = false;
    }
    const s = skyNow(skySpan);
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform2f(this.u.uRes, c.width, c.height);
    gl.uniform1f(this.u.uTime, this.time % 900);
    gl.uniform1f(this.u.uDist, this.dist);
    gl.uniform1f(this.u.uSpeed, this.speed);
    gl.uniform1f(this.u.uFog, this.fog);
    gl.uniform1f(this.u.uBreath, this.breath);
    gl.uniform1f(this.u.uRain, this.w.rain * (1 - 0.7 * this.w.tunnel));
    gl.uniform1f(this.u.uMoon, this.w.moon);
    gl.uniform1f(this.u.uTunnel, this.w.tunnel);
    gl.uniform1f(this.u.uReflect, 0.16 + 0.22 * this.w.tunnel);
    gl.uniform3fv(this.u.uZenith, s[0]);
    gl.uniform3fv(this.u.uHorizon, s[1]);
    gl.uniform4f(this.u.uPlat, ...this.plat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private init() {
    const c = document.createElement("canvas");
    c.className = "block h-full w-full";
    c.setAttribute("aria-hidden", "true");
    const gl = c.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) {
      this.failed = true;
      return;
    }
    const build = () => {
      const sh = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram()!;
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
        this.failed = true;
        return;
      }
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(p, "p");
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["uRes", "uTime", "uDist", "uSpeed", "uFog", "uRain", "uMoon", "uTunnel", "uReflect", "uBreath", "uZenith", "uHorizon", "uPlat"]) this.u[n] = gl.getUniformLocation(p, n);
      const units: [string, string, string][] = [
        ["far", "uFar", "x_far"],
        ["mid", "uMid", "x_mid"],
        ["near", "uNear", "x_near"],
        ["platform", "uPlatform", "x_platform"],
        ["refl", "uRefl", "refl"],
        ["mask", "uMask", ""],
      ];
      units.forEach(([name, uniform, file], i) => {
        const t = gl.createTexture()!;
        this.tex[name] = t;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, file === "x_platform" ? 255 : 0]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, name === "mask" || name === "refl" ? gl.CLAMP_TO_EDGE : gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform1i(gl.getUniformLocation(p, uniform), i);
        if (file) this.load(name, `${BASE}/scene/${file}.webp`, i);
      });
      this.maskDirty = true;
    };
    c.addEventListener("webglcontextlost", (e) => e.preventDefault());
    c.addEventListener("webglcontextrestored", build);
    this.gl = gl;
    this.canvas = c;
    this.text = document.createElement("canvas");
    this.strokes = document.createElement("canvas");
    this.mask = document.createElement("canvas");
    build();
  }

  private load(name: string, src: string, unit: number) {
    const gl = this.gl!;
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    img
      .decode()
      .then(() => {
        if (gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, this.tex[name]);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        this.loaded.add(name);
        if (this.reduced) this.settle();
      })
      .catch(() => {});
  }
}

/** Which hours the sky follows: the real clock, or dusk to dawn across the night's ride (0..1). */
let skySpan: number | null = null;
export const setSkySpan = (v: number | null) => {
  skySpan = v;
};

type Sky = [number[], number[]];
const DUSK: Sky = [[0.055, 0.075, 0.16], [0.44, 0.2, 0.15]];
const NIGHT: Sky = [[0.010, 0.016, 0.036], [0.045, 0.066, 0.115]];
const DAWN: Sky = [[0.09, 0.135, 0.25], [0.42, 0.27, 0.23]];

function skyNow(span: number | null): Sky {
  const mix = (a: Sky, b: Sky, k: number): Sky => [0, 1].map((i) => a[i].map((v, j) => v + (b[i][j] - v) * k)) as Sky;
  const st = (a: number, b: number, x: number) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  let h: number;
  if (span === null) {
    const d = new Date();
    h = d.getHours() + d.getMinutes() / 60;
    // It is always evening or later out there, whatever time you study.
    if (h > 7 && h < 18) h = 18;
  } else h = 18 + span * 12.5;
  const k = h < 12 ? h + 24 : h;
  return k < 24 ? mix(DUSK, NIGHT, st(18, 20.2, k)) : mix(NIGHT, DAWN, st(28.2, 30.5, k));
}

export const pane = new WindowEngine();
