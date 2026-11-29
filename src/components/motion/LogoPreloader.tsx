"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";

export function LogoPreloader() {
  const [visible, setVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const logoWrapperRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const loaded = sessionStorage.getItem("iskolarium_loaded") === "true";
      if (reduced || loaded) {
        sessionStorage.setItem("iskolarium_loaded", "true");
        document.documentElement.classList.remove("is-preloading");
        setVisible(false);
      }
    } catch {
      document.documentElement.classList.remove("is-preloading");
      setVisible(false);
    }
  }, []);

  useGSAP(
    () => {
      if (!visible || !containerRef.current) return;
      try {
        if (sessionStorage.getItem("iskolarium_loaded") === "true") return;
      } catch {}

      const tl = gsap.timeline({
        onComplete: () => {
          try {
            sessionStorage.setItem("iskolarium_loaded", "true");
          } catch {}
          document.documentElement.classList.remove("is-preloading");
          setVisible(false);
        },
      });

      tl.fromTo(logoWrapperRef.current, { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power3.out" })
        .fromTo(progressBarRef.current, { scaleX: 0, backgroundColor: "#E8453C", transformOrigin: "left center" }, { scaleX: 1, backgroundColor: "#F97316", duration: 0.25, ease: "power2.inOut" }, "-=0.05")
        .to(progressBarRef.current, { backgroundColor: "#FACC15", duration: 0.18, ease: "power2.out" })
        .to(containerRef.current, { opacity: 0, y: -12, duration: 0.3, ease: "power2.inOut", pointerEvents: "none" }, "+=0.06");
    },
    { scope: containerRef, dependencies: [visible] }
  );

  if (!visible) return null;

  return (
    <div id="iskolarium-preloader" ref={containerRef} className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#F8FAFC] select-none" role="status" aria-label="Loading Iskolarium">
      <div ref={logoWrapperRef} className="flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center p-3">
          <Image src="/logo.png" alt="Iskolarium Logo" width={48} height={48} className="w-10 h-10 object-contain" priority />
        </div>
        <div className="flex flex-col items-center text-center">
          <span className="font-display font-bold text-2xl tracking-tight text-[#0A4DA2] leading-none">Iskolarium</span>
          <span className="text-[12px] font-semibold text-[#64748B] tracking-wide mt-1.5">Expanding Access, Opening Opportunities</span>
        </div>
        <div className="w-[140px] h-[3px] bg-[#E2E8F0] rounded-full overflow-hidden mt-2">
          <div ref={progressBarRef} className="w-full h-full rounded-full" style={{ backgroundColor: "#E8453C" }} />
        </div>
      </div>
    </div>
  );
}
