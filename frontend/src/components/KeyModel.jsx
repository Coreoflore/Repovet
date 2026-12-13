import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { checkout } from '../checkout.js';

const parts = checkout.map(({ layer }) => layer);
const positions = [
  [0.85, 0.1],
  [0.105, 0.35],
  [0.911, 0.64],
  [0.15, 0.86],
];
const initial = [
  [0.73414, 0.26163],
  [0.25165, 0.54563],
  [0.75364, 0.57756],
  [0.24678, 0.74444],
];

export default function KeyModel({ step, advance, select, reduced, motion }) {
  const figure = useRef(null);
  const canvas = useRef(null);
  const api = useRef(null);
  useEffect(() => {
    const host = figure.current,
      surface = canvas.current;
    const lines = Array.from(host.querySelectorAll('polyline'));
    const dots = Array.from(host.querySelectorAll('circle'));
    const place = (i, x, y) => {
      const [endX, endY] = positions[i];
      lines[i].setAttribute(
        'points',
        [
          [x * 1000, y * 1000],
          [endX * 1000, y * 1000],
          [endX * 1000, endY * 1000],
        ].join(' ')
      );
      dots[i].setAttribute('cx', x * 1000);
      dots[i].setAttribute('cy', y * 1000);
    };
    function fallback() {
      delete host.dataset.live;
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      const scale = Math.min(w / 1155, h / 1072);
      initial.forEach(([x, y], i) =>
        place(i, 0.5 + ((x - 0.5) * 1155 * scale) / w, 0.5 + ((y - 0.5) * 1072 * scale) / h)
      );
    }
    fallback();
    let stopped = false,
      scene;
    const observer = new ResizeObserver(() => {
      if (!host.dataset.live) return fallback();
      scene.resize();
      draw();
    });
    observer.observe(host);
    const state = { phase: 0, spread: 0, focus: 0, press: 0, turn: 0, tilt: 0, drift: 0 };
    let frame;
    function draw() {
      frame = 0;
      if (scene && !scene.lost()) scene.render(state, place);
    }
    // Pointer tilt, layer travel and scroll can all update in one frame.
    function invalidate() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    if (!reduced)
      motion.current = (position) => {
        const next = Math.sin(position * Math.PI) * 0.12;
        if (state.drift !== next) {
          state.drift = next;
          invalidate();
        }
      };
    const turn = (x, y) =>
      gsap.to(state, {
        turn: x,
        tilt: y,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
        onUpdate: invalidate,
      });
    function pointer(e) {
      if (e.pointerType !== 'mouse') return;
      const rect = host.getBoundingClientRect();
      turn(
        ((e.clientX - rect.left) / rect.width - 0.5) * 0.44,
        (0.5 - (e.clientY - rect.top) / rect.height) * 0.25
      );
    }
    function reset() {
      turn(0, 0);
    }
    function move(to, instant) {
      if (!scene) return;
      const props = { phase: to ? 1 : 0, spread: to ? 0.73 : 0, focus: Math.max(0, to - 1) };
      if (instant) {
        Object.assign(state, props, { press: 0 });
        draw();
        return;
      }
      gsap.killTweensOf(state, 'focus,phase,spread,press');
      const start = to === 1 && state.phase < 0.1;
      if (start) gsap.to(state, { press: 1, duration: 0.12, onUpdate: invalidate });
      gsap.to(state, {
        ...props,
        press: 0,
        delay: start ? 0.13 : 0,
        duration: 0.63,
        ease: 'power3.inOut',
        onUpdate: invalidate,
      });
    }
    api.current = { move, current: 0 };
    function lost(e) {
      e.preventDefault();
      gsap.killTweensOf(state);
      fallback();
    }
    function restore() {
      requestAnimationFrame(() => {
        if (scene && !stopped) {
          scene.resize();
          move(api.current.current, true);
          host.dataset.live = 'true';
        }
      });
    }
    surface.addEventListener('webglcontextrestored', restore);
    surface.addEventListener('webglcontextlost', lost);
    let visibility;
    function loadScene() {
      Promise.all([
        import('../scene/keyScene.js'),
        document.fonts.load('600 16px "Geist Variable"'),
      ])
        .then(([module]) => {
          if (stopped) return;
          scene = module.keyScene(surface);
          scene.resize();
          move(api.current.current, true);
          host.dataset.live = 'true';

          host.addEventListener('pointermove', pointer);
          host.addEventListener('pointerleave', reset);
        })
        .catch(() => {
          if (!stopped) fallback();
        });
    }
    if (!reduced && 'WebGL2RenderingContext' in window) {
      // Opening setup or history directly should not start the 3D renderer.
      visibility = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || stopped) return;
        visibility.disconnect();
        loadScene();
      });
      visibility.observe(host);
    }
    return () => {
      stopped = true;
      visibility?.disconnect();
      motion.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      surface.removeEventListener('webglcontextlost', lost);
      surface.removeEventListener('webglcontextrestored', restore);
      host.removeEventListener('pointermove', pointer);
      host.removeEventListener('pointerleave', reset);
      gsap.killTweensOf(state);
      scene?.dispose();
      api.current = null;
    };
  }, [reduced, motion]);
  useEffect(() => {
    api.current.current = step;
    api.current.move(step, false);
  }, [step, reduced]);
  return (
    <div className={'assembly ' + (step ? 'inspecting' : '')} ref={figure}>
      <img className="key-poster" src="/enter.webp" alt="" fetchPriority="high" />
      <canvas aria-hidden="true" ref={canvas} />
      <svg
        className="leader-lines"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {parts.map((part, i) => (
          <g key={part} className={step === i + 1 ? 'chosen' : ''}>
            <polyline pathLength="1" />
            <circle r="6" />
          </g>
        ))}
      </svg>
      <button
        className="key-press"
        tabIndex={-1}
        aria-label={
          step === 4
            ? 'Reassemble'
            : step
              ? 'Show next layer'
              : 'Press Enter to explore the example'
        }
        onClick={advance}
      />
      {parts.map((part, i) => (
        <button
          key={part}
          style={{ left: positions[i][0] * 100 + '%', top: positions[i][1] * 100 + '%' }}
          className={'callout ' + (step === i + 1 ? 'selected' : '')}
          aria-pressed={step === i + 1}
          onClick={() => select(i + 1)}
        >
          <span>0{i + 1}</span> {part}
        </button>
      ))}
    </div>
  );
}
