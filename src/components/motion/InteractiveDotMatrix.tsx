"use client";

import React, { useEffect, useRef } from "react";

interface InteractiveDotMatrixProps {
  clearCenter?: boolean;
  className?: string;
}

export function InteractiveDotMatrix({
  clearCenter = false,
  className = "",
}: InteractiveDotMatrixProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Grid geometry per specifications: wider 30px spacing
    const SPACING = 30; // 30px uniform grid
    const RESTING_RADIUS = 2.2; // 2.2px base radius

    // Solid Scholar / Periwinkle Blue RGB (#3B82F6)
    const DOT_R = 59;
    const DOT_G = 130;
    const DOT_B = 246;

    // Deterministic pseudo-random generator based on (col, row)
    const getDeterministicRandom = (col: number, row: number) => {
      let h = (col * 374761393 + row * 668265263) ^ 0x5bf03635;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    // Smooth cursor tracking relative to canvas bounding box
    let cursorX = -3000;
    let cursorY = -3000;
    let targetCursorX = -3000;
    let targetCursorY = -3000;
    const LERP_FACTOR = 0.09; // ease = 0.09 per requirement

    // Smoothstep utility: clamps value between edge0 and edge1 and returns 0..1
    const smoothstep = (edge0: number, edge1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const handleResize = () => {
      if (!canvas) return;
      const parent = canvas.parentElement;
      const parentWidth = parent ? parent.offsetWidth : 0;
      const parentHeight = parent ? parent.offsetHeight : 0;
      const scrollHeight = parent ? parent.scrollHeight : 0;

      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parentWidth || rect.width || window.innerWidth;
      height = Math.max(parentHeight, scrollHeight, rect.height, window.innerHeight);

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);

        if (prefersReducedMotion) {
          drawStaticGrid();
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      targetCursorX = e.clientX - rect.left;
      targetCursorY = e.clientY - rect.top;
    };

    const handlePointerLeave = () => {
      targetCursorX = -3000;
      targetCursorY = -3000;
    };

    const drawStaticGrid = () => {
      ctx.fillStyle = "#F4F8FF";
      ctx.fillRect(0, 0, width, height);

      let colIdx = 0;
      for (let x = SPACING / 2; x < width; x += SPACING, colIdx++) {
        let rowIdx = 0;
        for (let y = SPACING / 2; y < height; y += SPACING, rowIdx++) {
          const rand = getDeterministicRandom(colIdx, rowIdx);
          const alpha = 0.12 + 0.66 * rand; // 0.12 to 0.78

          ctx.beginPath();
          ctx.arc(x, y, RESTING_RADIUS, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${DOT_R}, ${DOT_G}, ${DOT_B}, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }
    };

    let time = 0;
    let isTabVisible = document.visibilityState === "visible";

    const handleVisibilityChange = () => {
      isTabVisible = document.visibilityState === "visible";
      if (isTabVisible && !prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    let checkInterval: NodeJS.Timeout | null = null;

    const render = () => {
      if (!isTabVisible) return;

      time += 0.012; // slow subtle drift

      // Smooth mouse lerp
      cursorX += (targetCursorX - cursorX) * LERP_FACTOR;
      cursorY += (targetCursorY - cursorY) * LERP_FACTOR;

      // Daylight Off-White background fill (#F4F8FF)
      ctx.fillStyle = "#F4F8FF";
      ctx.fillRect(0, 0, width, height);

      const INTERACTION_R = 200; // Interaction radius R = 200px
      const RIDGE_DIST = 85; // Concentric fold ridge around 85px

      let colIdx = 0;
      for (let x0 = SPACING / 2; x0 < width; x0 += SPACING, colIdx++) {
        let rowIdx = 0;
        for (let y0 = SPACING / 2; y0 < height; y0 += SPACING, rowIdx++) {
          const rand = getDeterministicRandom(colIdx, rowIdx);
          // Resting opacity between 0.12 and 0.78 + gentle subtle drift
          const baseAlpha = 0.12 + 0.66 * rand;
          const drift = 0.03 * Math.sin(time + rand * 6.28);
          let alpha = Math.max(0.1, Math.min(0.85, baseAlpha + drift));
          let radius = RESTING_RADIUS;

          // Distance vector from smoothed cursor
          const dx = x0 - cursorX;
          const dy = y0 - cursorY;
          const dist = Math.sqrt(dx * dx + dy * dy);

          let renderX = x0;
          let renderY = y0;

          if (dist < INTERACTION_R && dist > 0.001) {
            // Normalized falloff u = 1 - dist / R smoothed
            const rawU = 1 - dist / INTERACTION_R;
            const u = smoothstep(0, 1, rawU);

            // Tactile fold wave:
            // Creates a concentric ridge at dist ~ 85px, pushing outward with subtle compression
            const angle = (dist / INTERACTION_R) * Math.PI * 2;
            const foldWave = Math.sin(angle); // sinusoidal fold crest and trough

            // Maximum displacement ~ 10px - 14px
            const maxDisp = 12.5;
            const dispMagnitude = foldWave * u * maxDisp;

            // Unit direction from cursor
            const nx = dx / dist;
            const ny = dy / dist;

            renderX = x0 + nx * dispMagnitude;
            renderY = y0 + ny * dispMagnitude;

            // Modulate dot radius: 2.2px up to 3.1px along the fold ridge, 1.7px in trough
            const ridgeProximity = Math.exp(
              -Math.pow(dist - RIDGE_DIST, 2) / (2 * 45 * 45)
            );
            const innerTrough = Math.exp(-Math.pow(dist, 2) / (2 * 40 * 40));

            radius =
              RESTING_RADIUS +
              (3.1 - RESTING_RADIUS) * ridgeProximity * u -
              (RESTING_RADIUS - 1.7) * innerTrough * u;

            // Modulate dot opacity: +0.18 boost along fold crest, no blank holes
            alpha = Math.min(0.95, alpha + 0.18 * ridgeProximity * u);
          }

          ctx.beginPath();
          ctx.arc(renderX, renderY, Math.max(1.2, radius), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${DOT_R}, ${DOT_G}, ${DOT_B}, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    handleResize();

    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Observe parent element (page container) resize so dynamic data loading expands the canvas
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      if (canvas.parentElement) {
        resizeObserver.observe(canvas.parentElement);
      }
      resizeObserver.observe(canvas);
    }

    // Periodic safeguard check to guarantee canvas always covers full container height
    checkInterval = setInterval(() => {
      if (canvas.parentElement) {
        const ph = Math.max(canvas.parentElement.offsetHeight, canvas.parentElement.scrollHeight);
        if (Math.abs(ph - height) > 20) {
          handleResize();
        }
      }
    }, 1000);

    if (!prefersReducedMotion) {
      animationFrameId = requestAnimationFrame(render);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (checkInterval) {
        clearInterval(checkInterval);
      }
      cancelAnimationFrame(animationFrameId);
    };
  }, [clearCenter]);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 w-full h-full pointer-events-none z-0 ${className}`}
      aria-hidden="true"
    />
  );
}
