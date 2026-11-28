"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";

export function LogoPreloader() {
  const [mounted, setMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const logoWrapperRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Only run on client
    setMounted(true);

    try {
      // 1. Reduced motion check
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (prefersReducedMotion) {
        sessionStorage.setItem("iskolarium_loaded", "true");
        setShouldRender(false);
        return;
      }

      // 2. Gate with sessionStorage to avoid annoying repeats on internal navigations
      const hasLoaded = sessionStorage.getItem("iskolarium_loaded");
      if (hasLoaded) {
        setShouldRender(false);
        return;
      }

      // First visit in session — render preloader
      setShouldRender(true);
    } catch {
      // Fallback for sandboxed or restricted storage environments
      setShouldRender(false);
    }
  }, []);

  useGSAP(
    () => {
      if (!shouldRender || !containerRef.current) return;

      const tl = gsap.timeline({
        onComplete: () => {
          try {
            sessionStorage.setItem("iskolarium_loaded", "true");
          } catch {
            // Ignore
          }
          setShouldRender(false);
        },
      });

      // 1. Logo mark and wordmark scale + fade entrance
      tl.fromTo(
        logoWrapperRef.current,
        {
          opacity: 0,
          scale: 0.94,
        },
        {
          opacity: 1,
          scale: 1,
          duration: 0.4,
          ease: "power3.out",
        }
      );

      // 2. Crisp 140px × 3px pill progress track filling smoothly across Torch spectrum (Red -> Orange -> Yellow)
      tl.fromTo(
        progressBarRef.current,
        {
          scaleX: 0,
          backgroundColor: "#E8453C", // Torch Red
          transformOrigin: "left center",
        },
        {
          scaleX: 1,
          backgroundColor: "#F97316", // Torch Orange
          duration: 0.25,
          ease: "power2.inOut",
        },
        "-=0.1"
      );

      tl.to(
        progressBarRef.current,
        {
          backgroundColor: "#FACC15", // Torch Yellow
          duration: 0.2,
          ease: "power2.out",
        }
      );

      // 3. Exit smoothly: subtle upward slide -16px and fade out
      tl.to(
        containerRef.current,
        {
          opacity: 0,
          y: -16,
          duration: 0.35,
          ease: "power2.inOut",
          pointerEvents: "none",
        },
        "+=0.08"
      );
    },
    { scope: containerRef, dependencies: [shouldRender] }
  );

  if (!mounted || !shouldRender) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#F8FAFC] select-none"
      role="status"
      aria-label="Loading Iskolarium"
    >
      <div
        ref={logoWrapperRef}
        className="flex flex-col items-center justify-center gap-4"
      >
        {/* Iskolarium Brand Logo Mark */}
        <div className="w-16 h-16 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center p-3">
          <Image
            src="/logo.png"
            alt="Iskolarium Logo"
            width={48}
            height={48}
            className="w-10 h-10 object-contain"
            priority
          />
        </div>

        {/* Wordmark & Tagline */}
        <div className="flex flex-col items-center text-center">
          <span className="font-display font-bold text-2xl tracking-tight text-[#0A4DA2] leading-none">
            Iskolarium
          </span>
          <span className="text-[12px] font-semibold text-[#64748B] tracking-wide mt-1.5">
            Expanding Access, Opening Opportunities
          </span>
        </div>

        {/* Crisp 140px × 3px Solid Pill Progress Track */}
        <div className="w-[140px] h-[3px] bg-[#E2E8F0] rounded-full overflow-hidden mt-2">
          <div
            ref={progressBarRef}
            className="w-full h-full rounded-full"
            style={{ backgroundColor: "#E8453C" }}
          />
        </div>
      </div>
    </div>
  );
}
