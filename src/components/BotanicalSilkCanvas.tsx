import { useEffect, useRef } from 'react';

interface BotanicalSilkCanvasProps {
  variant?: 'light' | 'crimson';
  className?: string;
}

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec2 u_res;
  uniform vec2 u_mouse;
  uniform float u_time;
  uniform float u_scroll;
  uniform float u_variant;

  // Soft silk domain warp for organic botanical light caustics
  float wave(vec2 p, float t) {
    float v = sin(p.x * 2.1 + t * 0.42 + sin(p.y * 1.9 - t * 0.25) * 1.35);
    v += cos(p.y * 2.6 - t * 0.34 + cos(p.x * 1.6 + t * 0.28) * 1.15) * 0.72;
    v += sin((p.x + p.y) * 1.7 + t * 0.18) * 0.48;
    return v / 2.2;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(u_res, vec2(1.0));
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);

    float distMouse = length(p - m);
    float mouseRipple = exp(-distMouse * 2.2) * 0.35;
    float t = u_time + u_scroll * 2.4;

    vec2 q = vec2(wave(p * 1.25 + m * 0.22, t), wave(p * 1.1 - vec2(1.4, -0.7), t * 0.85));
    float silk = wave(p * 1.55 + q * 0.65 + mouseRipple * (p - m), t * 0.65);
    float sheen = smoothstep(-0.65, 0.92, silk + mouseRipple * 0.75);
    float veil = smoothstep(0.15, 0.95, sin((p.x * 1.4 - p.y * 0.9 + q.x * 0.6) * 2.1 + t * 0.3) * 0.5 + 0.5);

    if (u_variant < 0.5) {
      // Light alabaster silk with whisper-soft rose-petal & hibiscus warmth
      vec3 base = vec3(0.961, 0.961, 0.969);
      vec3 pearl = vec3(0.996, 0.992, 0.994);
      vec3 blush = vec3(0.957, 0.890, 0.902);
      vec3 hibiscus = vec3(0.840, 0.620, 0.665);

      vec3 col = mix(base, pearl, sheen);
      col = mix(col, blush, veil * 0.42);
      col = mix(col, hibiscus, smoothstep(0.68, 1.15, sheen + mouseRipple * 0.55) * 0.14);
      gl_FragColor = vec4(col, 1.0);
    } else {
      // Deep editorial crimson silk with luminous burgundy caustics
      vec3 deep = vec3(0.515, 0.043, 0.125);
      vec3 crimson = vec3(0.663, 0.067, 0.173);
      vec3 velvet = vec3(0.765, 0.125, 0.245);
      vec3 roseGlow = vec3(0.885, 0.295, 0.385);

      vec3 col = mix(deep, crimson, sheen);
      col = mix(col, velvet, veil * 0.45);
      col = mix(col, roseGlow, smoothstep(0.62, 1.15, sheen + mouseRipple * 0.8) * 0.28);
      gl_FragColor = vec4(col, 1.0);
    }
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function BotanicalSilkCanvas({ variant = 'light', className = '' }: BotanicalSilkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });

    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    const resLoc = gl.getUniformLocation(program, 'u_res');
    const mouseLoc = gl.getUniformLocation(program, 'u_mouse');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const scrollLoc = gl.getUniformLocation(program, 'u_scroll');
    const variantLoc = gl.getUniformLocation(program, 'u_variant');

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    let width = 1;
    let height = 1;
    let isVisible = true;
    let rafId = 0;
    const startTime = performance.now();

    const targetMouse = { x: 0.65, y: 0.45 };
    const currentMouse = { x: 0.65, y: 0.45 };
    let scrollNorm = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    const drawFrame = (timeSec: number) => {
      currentMouse.x += (targetMouse.x - currentMouse.x) * 0.06;
      currentMouse.y += (targetMouse.y - currentMouse.y) * 0.06;

      gl.useProgram(program);
      gl.enableVertexAttribArray(posLoc);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(resLoc, width, height);
      gl.uniform2f(mouseLoc, currentMouse.x, currentMouse.y);
      gl.uniform1f(timeLoc, timeSec);
      gl.uniform1f(scrollLoc, scrollNorm);
      gl.uniform1f(variantLoc, variant === 'crimson' ? 1.0 : 0.0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      targetMouse.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      targetMouse.y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    };

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollNorm = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    const loop = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      drawFrame((now - startTime) / 1000);
      rafId = window.requestAnimationFrame(loop);
    };

    resize();
    drawFrame(0);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (prefersReduced || !isVisible) drawFrame(0);
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible && !prefersReduced && rafId === 0) {
          rafId = window.requestAnimationFrame(loop);
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(canvas);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`silk-canvas silk-canvas--${variant} ${className}`.trim()}
    />
  );
}
