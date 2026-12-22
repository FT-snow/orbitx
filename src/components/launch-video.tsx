"use client";

import { useEffect, useRef } from "react";

// Plays only while on screen, and stays on its poster frame for reduced motion.
export default function LaunchVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      src="/launch.mp4"
      poster="/launch-poster.jpg"
      muted
      loop
      playsInline
      preload="none"
      aria-label="Artemis I lifting off at night"
      className="absolute inset-0 size-full object-cover"
    />
  );
}
