import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./beyond-the-bite.css";

const FRAME_COUNT = 60;
// Frames 30–44 contain a second, ghosted burger. A brief light dip hides the cut.
const CLEAN_FIRST_END = 29;
const CLEAN_SECOND_START = 45;
const frameUrl = (index) => `/beyond-the-bite/frames/frame-${String(index).padStart(3, "0")}.webp`;
const chapters = [
  { label: "THE CRAVING", title: "It starts with a craving.", description: "An appetite for something extraordinary." },
  { label: "THE INGREDIENTS", title: "Every layer matters.", description: "The details make every bite worth savouring." },
  { label: "THE CREATION", title: "Made to satisfy.", description: "Every layer returns to its place." },
  { label: "THE EXPERIENCE", title: "Your next bite awaits.", description: "Find the meal that speaks to you." },
];

function frameAt(progress) {
  if (progress < 0.25 || progress >= 0.75) return { index: 0, veil: 0 };
  const separation = progress < 0.5 ? (progress - 0.25) * 4 : 1 - (progress - 0.5) * 4;
  if (separation < 0.38) return { index: Math.round(separation / 0.38 * CLEAN_FIRST_END), veil: 0 };
  if (separation > 0.62) return { index: CLEAN_SECOND_START + Math.round((separation - 0.62) / 0.38 * (FRAME_COUNT - 1 - CLEAN_SECOND_START)), veil: 0 };
  const dip = (separation - 0.38) / 0.24;
  return { index: dip < 0.5 ? CLEAN_FIRST_END : CLEAN_SECOND_START, veil: Math.sin(dip * Math.PI) };
}

export default function BeyondTheBite() {
  const root = useRef(null);
  const canvas = useRef(null);
  const [chapter, setChapter] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => { scrollTo({ top: 0, behavior: "instant" }); }, []);

  useEffect(() => {
    const stage = root.current;
    const surface = canvas.current;
    const context = surface.getContext("2d", { alpha: false, desynchronized: true });
    if (!context) {
      queueMicrotask(() => setFailed(true));
      return undefined;
    }
    const frames = Array(FRAME_COUNT);
    const pending = new Set();
    const unavailable = new Set();
    const dataSaver = navigator.connection?.saveData;
    let requestedFrame = 0;
    let veil = 0;
    let zoom = 1;
    let frameRequest = 0;
    let preloadTimer = 0;
    let active = true;

    const paint = () => {
      frameRequest = 0;
      if (!active) return;
      let index = reducedMotion ? 0 : requestedFrame;
      if (!frames[index]) {
        let distance = FRAME_COUNT;
        for (let candidate = 0; candidate < FRAME_COUNT; candidate += 1) {
          if (frames[candidate] && Math.abs(candidate - requestedFrame) < distance) {
            index = candidate;
            distance = Math.abs(candidate - requestedFrame);
          }
        }
      }
      const image = frames[index];
      if (!image) return;
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      if (!width || !height) return;
      const pixelRatio = Math.min(devicePixelRatio || 1, width < 800 ? 1.5 : 2);
      const pixelsWide = Math.round(width * pixelRatio);
      const pixelsHigh = Math.round(height * pixelRatio);
      if (surface.width !== pixelsWide || surface.height !== pixelsHigh) {
        surface.width = pixelsWide;
        surface.height = pixelsHigh;
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.fillStyle = "#101112";
      context.fillRect(0, 0, width, height);
      context.save();
      context.translate(width / 2, height / 2);
      context.scale(zoom, zoom);
      context.translate(-width / 2, -height / 2);
      if (width < 800) {
        const imageHeight = Math.min(width * (720 / 620), height * 0.6);
        const sourceWidth = Math.min(1280, width * (720 / imageHeight));
        const sourceX = 1280 - sourceWidth;
        const top = Math.min(92, Math.max(44, height * 0.09));
        context.drawImage(image, sourceX, 0, sourceWidth, 720, 0, top, width, imageHeight);
        const fade = context.createLinearGradient(0, top + imageHeight - 100, 0, top + imageHeight + 12);
        fade.addColorStop(0, "rgba(16,17,18,0)");
        fade.addColorStop(1, "#101112");
        context.fillStyle = fade;
        context.fillRect(0, top + imageHeight - 100, width, 112);
      } else {
        const scale = Math.max(width / 1280, height / 720);
        const sourceWidth = width / scale;
        const sourceHeight = height / scale;
        const sourceX = Math.max(0, (1280 - sourceWidth) * 0.85);
        const sourceY = Math.max(0, (720 - sourceHeight) * 0.5);
        context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
      }
      context.restore();
      if (veil > 0) {
        context.fillStyle = `rgba(16,17,18,${veil})`;
        context.fillRect(0, 0, width, height);
      }
      surface.dataset.frame = String(index);
      surface.dataset.transition = veil > 0 ? "light-dip" : "none";
      if (index === 0) setReady(true);
    };
    const requestPaint = () => {
      if (!frameRequest) frameRequest = requestAnimationFrame(paint);
    };
    const loadFrame = (index) => {
      if (index < 0 || index >= FRAME_COUNT || (index > CLEAN_FIRST_END && index < CLEAN_SECOND_START) || frames[index] || pending.has(index) || unavailable.has(index)) return;
      const image = new Image();
      image.decoding = "async";
      pending.add(index);
      image.onload = () => {
        if (!active) return;
        pending.delete(index);
        frames[index] = image;
        requestPaint();
      };
      image.onerror = () => {
        pending.delete(index);
        unavailable.add(index);
        if (index === 0 && active) setFailed(true);
      };
      image.src = frameUrl(index);
    };
    const update = () => {
      const range = Math.max(1, stage.offsetHeight - innerHeight);
      const progress = Math.max(0, Math.min(1, (scrollY - stage.offsetTop) / range));
      stage.style.setProperty("--bt-progress", progress);
      setChapter((current) => {
        const next = Math.min(3, Math.floor(progress * 4));
        return current === next ? current : next;
      });
      const mapped = reducedMotion ? { index: 0, veil: 0 } : frameAt(progress);
      requestedFrame = mapped.index;
      veil = mapped.veil;
      zoom = reducedMotion || progress >= 0.25 ? 1 : 1 + 0.035 * (progress / 0.25) ** 2;
      if (!reducedMotion) for (const near of [requestedFrame, requestedFrame - 1, requestedFrame + 1, requestedFrame + 2]) loadFrame(near);
      requestPaint();
    };

    loadFrame(0);
    if (!reducedMotion && !dataSaver) {
      const queue = [CLEAN_FIRST_END, CLEAN_SECOND_START, 59,
        ...Array.from({ length: CLEAN_FIRST_END }, (_, i) => i + 1),
        ...Array.from({ length: FRAME_COUNT - CLEAN_SECOND_START - 1 }, (_, i) => CLEAN_SECOND_START + 1 + i)];
      let cursor = 0;
      preloadTimer = setInterval(() => {
        for (let count = 0; count < 4 && cursor < queue.length; count += 1) loadFrame(queue[cursor++]);
        if (cursor >= queue.length) clearInterval(preloadTimer);
      }, 95);
    }
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
    return () => {
      active = false;
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      clearInterval(preloadTimer);
      cancelAnimationFrame(frameRequest);
    };
  }, [reducedMotion]);

  const jumpTo = (index, instant = false) => {
    const range = root.current.offsetHeight - innerHeight;
    const stop = [0.06, 0.31, 0.56, 0.81][index];
    scrollTo({ top: root.current.offsetTop + range * stop, behavior: instant || reducedMotion ? "instant" : "smooth" });
  };

  return (
    <main className="bt-experience" ref={root}>
      <div className="bt-stage">
        <img className="bt-poster" src={frameUrl(0)} alt="" aria-hidden="true" />
        <canvas ref={canvas} className={`bt-canvas${ready ? " is-ready" : ""}`} role="img" aria-label={reducedMotion ? "A gourmet burger" : "A gourmet burger separates into ingredients and reassembles as you scroll"} />
        <div className="bt-shade" aria-hidden="true" />
        <header className="bt-header">
          <Link className="bt-brand" to="/" aria-label="QuickBite home"><span>Q</span> QuickBite<b>.</b></Link>
          <span className="bt-edition">BEYOND THE BITE <i /> AN INTERACTIVE FOOD STORY</span>
          <div className="bt-header-actions"><button type="button" onClick={() => jumpTo(3, true)}>SKIP STORY</button><Link to="/" aria-label="Exit experience">EXIT EXPERIENCE <span aria-hidden="true">↗</span></Link></div>
        </header>
        <nav className="bt-chapters" aria-label="Story chapters">
          {chapters.map((item, index) => <button type="button" key={item.label} className={chapter === index ? "is-active" : ""} aria-current={chapter === index ? "step" : undefined} aria-label={`Go to ${item.label.toLowerCase()} chapter`} onClick={() => jumpTo(index)}><span>0{index + 1}</span><i /><em>{item.label}</em></button>)}
        </nav>
        <section className="bt-copy" key={chapter} aria-live="polite">
          <span className="bt-kicker"><i /> 0{chapter + 1} / {chapters[chapter].label}</span>
          <h1>{chapters[chapter].title}</h1>
          <p>{chapters[chapter].description}</p>
          {chapter === 3 && <Link className="bt-menu-link" to="/menu">EXPLORE THE MENU <span aria-hidden="true">↗</span></Link>}
        </section>
        <footer className="bt-footer"><span>QUICKBITE <b>/</b> BEYOND THE BITE</span><span>{reducedMotion ? "STATIC VIEW · REDUCED MOTION" : chapter === 3 ? "THE STORY CONTINUES" : "SCROLL TO EXPLORE ↓"}</span><span>0{chapter + 1} <b>/</b> 04</span></footer>
        <div className="bt-progress" aria-hidden="true"><div /></div>
        {!ready && !failed && <div className="bt-loading" role="status">Preparing the moment<span>...</span></div>}
        {failed && <p className="bt-fallback" role="status">The animation is unavailable. The burger preview remains visible.</p>}
      </div>
    </main>
  );
}
