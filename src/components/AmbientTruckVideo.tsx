import { useEffect, useRef } from "react";

interface AmbientTruckVideoProps {
  src: string;
  opacity?: number;
  className?: string;
}

/** Lightweight muted background truck video that auto-pauses when off-screen */
export function AmbientTruckVideo({
  src,
  opacity = 0.28,
  className = "",
}: AmbientTruckVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      v.pause();
      return;
    }

    if (!("IntersectionObserver" in window)) {
      v.play().catch(() => {});
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(v);
    return () => observer.disconnect();
  }, [src]);

  return (
    <video
      ref={videoRef}
      className={`tk-ambient-vid ${className}`.trim()}
      src={src}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      style={{ opacity }}
    />
  );
}
