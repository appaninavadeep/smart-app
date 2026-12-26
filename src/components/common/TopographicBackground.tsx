import React, { useEffect, useRef } from 'react';

const CONTOUR_TEXTURE_URL = '/assets/contour-wallpaper.png';

const VERTEX_SHADER = 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}';

const FRAGMENT_SHADER = `precision highp float;
uniform sampler2D tex;uniform vec2 res,mouse,par,drag;uniform float t,power,scale,lightMode;uniform vec3 rip;
vec2 mir(vec2 u){return 1.-abs(mod(u,2.)-1.);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
 float u=min(res.x,res.y);
 vec2 d=p-mouse;float r=length(d)/u;
 float near=exp(-r*r*22.)*power;
 vec2 q=p-d*near*.45;
 q+=par-drag*near*.5;
 float age=t-rip.z,k=length(p-rip.xy)/u;
 float wave=exp(-pow((k-age*.6)*14.,2.))*exp(-age*1.6);
 q+=normalize(p-rip.xy+.001)*wave*u*.03;
 vec2 uv=(q-res*.5)/(vec2(720.,1280.)*scale)+.5;
 uv+=vec2(sin(uv.y*5.+t*.3)+sin(uv.y*11.-t*.2)*.35,
          cos(uv.x*6.-t*.26)+cos(uv.x*9.+uv.y*4.+t*.16)*.35)*.014;
 float v=texture2D(tex,mir(uv)).r;
 float glow=clamp(near*1.0+wave,0.,1.);
 vec3 col;
 if(lightMode>.5){
  vec3 baseBg=vec3(0.910,0.863,0.769);
  vec3 lineInk=mix(vec3(0.765,0.710,0.600),vec3(0.122,0.239,0.169),glow*.85);
  col=mix(baseBg,lineInk,smoothstep(0.06,0.52,v)*0.32);
 }else{
  vec3 baseBg=vec3(0.047,0.047,0.047);
  vec3 lineInk=mix(vec3(0.24,0.22,0.19),vec3(0.32,0.52,0.39),glow*.75);
  col=mix(baseBg,lineInk,smoothstep(0.05,0.48,v)*0.58);
 }
 gl_FragColor=vec4(col,1.);
}`;

export const TopographicBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'default',
    });

    if (!gl) {
      canvas.style.background = `url("${CONTOUR_TEXTURE_URL}") center/cover no-repeat #000`;
      return;
    }

    let disposed = false;
    let rafId = 0;
    let program: WebGLProgram | null = null;
    let vShader: WebGLShader | null = null;
    let fShader: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;
    let running = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';

    let dpr = 1;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let power = 0;
    let last = -1e9;
    let rip: [number, number, number] = [0, 0, -99];
    let px = 0;
    let py = 0;

    let uniforms: {
      res: WebGLUniformLocation | null;
      mouse: WebGLUniformLocation | null;
      t: WebGLUniformLocation | null;
      power: WebGLUniformLocation | null;
      scale: WebGLUniformLocation | null;
      lightMode: WebGLUniformLocation | null;
      rip: WebGLUniformLocation | null;
      par: WebGLUniformLocation | null;
      drag: WebGLUniformLocation | null;
    } | null = null;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let calm = motionQuery.matches;
    let isLight = document.documentElement.classList.contains('light');

    const size = () => {
      const mobile = window.innerWidth < 768;
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const move = (e: PointerEvent) => {
      tx = e.clientX * dpr;
      ty = e.clientY * dpr;
      if (power < 0.02) {
        x = tx;
        y = ty;
      }
      last = performance.now();
    };

    const onDown = (e: PointerEvent) => {
      move(e);
      rip = [tx, ty, performance.now() / 1000];
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      calm = e.matches;
    };

    let lastFrameMs = 0;
    const frame = (now = 0) => {
      if (disposed || !uniforms) return;
      rafId = requestAnimationFrame(frame);
      if (document.hidden) return;
      // Throttle background contour shader to ~30fps on phones to prevent UI frame drops
      if (canvas.width < 1000 && now - lastFrameMs < 32) return;
      lastFrameMs = now;
      x += (tx - x) * 0.09;
      y += (ty - y) * 0.09;
      power += ((now - last < 1800 ? 1 : 0) - power) * 0.05;
      const s = now / 1000;
      const m = calm ? 0 : 1;
      px += ((tx - canvas.width / 2) * 0.035 * m - px) * 0.04;
      py += ((ty - canvas.height / 2) * 0.035 * m - py) * 0.04;
      const lim = 80 * dpr;
      const cl = (v: number) => Math.max(-lim, Math.min(lim, v)) * m;

      gl.uniform2f(uniforms.par, px, py);
      gl.uniform2f(uniforms.drag, cl(tx - x), cl(ty - y));
      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform2f(uniforms.mouse, x, y);
      gl.uniform1f(uniforms.t, calm ? s * 0.15 : s);
      gl.uniform1f(uniforms.power, power);
      gl.uniform1f(uniforms.lightMode, isLight ? 1.0 : 0.0);
      gl.uniform1f(
        uniforms.scale,
        Math.max(canvas.height / 1280, Math.min(canvas.width / 720, dpr * 0.9)),
      );
      gl.uniform3f(uniforms.rip, rip[0], rip[1], calm ? s * 0.15 - (s - rip[2]) : rip[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const compileShader = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const start = () => {
      if (disposed || running) return;
      running = true;

      vShader = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
      fShader = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      program = gl.createProgram();
      if (!vShader || !fShader || !program) return;

      gl.attachShader(program, vShader);
      gl.attachShader(program, fShader);
      gl.linkProgram(program);
      gl.useProgram(program);

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const L = (name: string) => gl.getUniformLocation(program!, name);
      uniforms = {
        res: L('res'),
        mouse: L('mouse'),
        t: L('t'),
        power: L('power'),
        scale: L('scale'),
        lightMode: L('lightMode'),
        rip: L('rip'),
        par: L('par'),
        drag: L('drag'),
      };

      const themeObserver = new MutationObserver(() => {
        isLight = document.documentElement.classList.contains('light');
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      size();
      x = tx = canvas.width / 2;
      y = ty = canvas.height / 2;

      window.addEventListener('resize', size, { passive: true });
      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      motionQuery.addEventListener?.('change', onMotionChange);

      rafId = requestAnimationFrame(frame);
    };

    img.onload = start;
    img.onerror = () => {
      if (!disposed) {
        canvas.style.background = '#000';
      }
    };
    img.src = CONTOUR_TEXTURE_URL;

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', size);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', onDown);
      motionQuery.removeEventListener?.('change', onMotionChange);
      if (texture) gl.deleteTexture(texture);
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      if (vShader) gl.deleteShader(vShader);
      if (fShader) gl.deleteShader(fShader);
    };
  }, []);

    return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[var(--bg-base)]"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Moving contour lines"
        className="block h-full w-full pointer-events-none"
      />
    </div>
  );
};
