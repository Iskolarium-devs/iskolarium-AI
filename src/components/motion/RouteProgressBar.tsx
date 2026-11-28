"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function RouteProgressBar() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Intercept clicks on internal navigation links
    const handleLinkClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest("a");
      if (!target || !target.href) return;

      const url = new URL(target.href, window.location.href);
      const isInternal = url.origin === window.location.origin;
      const isSamePath = url.pathname === window.location.pathname;
      const isAnchorOnly = target.getAttribute("href")?.startsWith("#");

      if (isInternal && !isSamePath && !isAnchorOnly && target.target !== "_blank") {
        setActive(true);
        setProgress(28);

        const timer1 = setTimeout(() => setProgress(65), 100);
        const timer2 = setTimeout(() => setProgress(88), 300);

        return () => {
          clearTimeout(timer1);
          clearTimeout(timer2);
        };
      }
    };

    document.addEventListener("click", handleLinkClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleLinkClick, { capture: true });
    };
  }, []);

  // When pathname changes, route has loaded
  useEffect(() => {
    if (active) {
      setProgress(100);
      const timer = setTimeout(() => {
        setActive(false);
        setProgress(0);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [pathname]);

  if (!active && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[10000] pointer-events-none"
    >
      <div
        className="h-full bg-[#0A4DA2] rounded-r-full shadow-[0_0_8px_rgba(10,77,162,0.4)]"
        style={{
          width: `${progress}%`,
          opacity: progress === 100 ? 0 : 1,
          transition:
            progress === 100
              ? "width 180ms ease-out, opacity 200ms ease-in 100ms"
              : "width 280ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      />
    </div>
  );
}
