"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Image from "next/image";
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string };
const MotionContext = createContext({ paused: true });

export function WarcraftMotion({ children }: { children: React.ReactNode }) {
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    let armed = false;
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => setPaused(!armed || reduced.matches || !!connection?.saveData);
    const enable = () => { armed = true; update(); };
    // Finish the first image, fonts and controls before decorative video starts.
    const schedule = () => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(enable, { timeout: 1800 });
      else timer = setTimeout(enable, 200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    reduced.addEventListener("change", update);
    connection?.addEventListener("change", update);
    return () => {
      window.removeEventListener("load", schedule);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      clearTimeout(timer);
      reduced.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
    };
  }, []);
  return <MotionContext.Provider value={{ paused }}><div className="warcraft-motion-root" data-motion={paused ? "paused" : "playing"}>{children}</div></MotionContext.Provider>;
}
type AmbientVideoProps = { src: string; poster: string; className?: string; priority?: boolean; preloadDistance?: number; sizes?: string; frozen?: boolean; onReadyChange?: (ready: boolean) => void };
export function AmbientVideo(props: AmbientVideoProps) {
  return <AmbientScene key={props.src} {...props}/>;
}
function AmbientScene({ src, poster, className = "", priority = false, preloadDistance = 120, sizes = "100vw" }: AmbientVideoProps) {
  const { paused } = useContext(MotionContext);
  const root = useRef<HTMLDivElement>(null), ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false), [near, setNear] = useState(false);
  const [ready, setReady] = useState(false), [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const element = root.current; if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .01 });
    const prepare = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: `${preloadDistance}px 0px` });
    observer.observe(element); prepare.observe(element);
    return () => { observer.disconnect(); prepare.disconnect(); };
  }, [preloadDistance]);
  // Keep downloaded clips when scrolling away; never start distant clips.
  useEffect(() => { if (!paused && near) setLoaded(true); }, [paused, near]);
  const enabled = loaded && !paused;
  useEffect(() => {
    const element = ref.current; if (!element || !enabled || !visible) return;
    // Retry on a gesture only when autoplay is blocked. Idle clips need no input listener.
    let active = true;
    const sync = () => {
      if (document.hidden) element.pause();
      else if (element.paused) void element.play().catch(error => {
        if (active && error.name === "NotAllowedError")
          document.addEventListener("pointerdown", sync, { once: true, passive: true });
      });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      element.pause();
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("pointerdown", sync);
    };
  }, [visible, enabled]);
  return <div ref={root} className={`wc-ambient ${className}`} aria-hidden="true" data-motion={paused ? "reduced" : visible ? "visible" : "offscreen"}>
    <Image src={poster} alt="" fill sizes={sizes} quality={priority ? 95 : 85} priority={priority}/>
    <video ref={ref} src={enabled ? src : undefined} muted loop playsInline disablePictureInPicture disableRemotePlayback
      tabIndex={-1} preload={enabled ? "auto" : "none"} onPlaying={() => setReady(true)}
      onEmptied={() => setReady(false)} onError={() => setReady(false)} style={{ opacity: enabled && ready ? 1 : 0 }}/>
  </div>;
}
