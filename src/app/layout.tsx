import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { Footer } from "@/components/Footer/Footer";
import { LogoPreloader } from "@/components/motion/LogoPreloader";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { RouteProgressBar } from "@/components/motion/RouteProgressBar";
import { RouteTransition } from "@/components/motion/RouteTransition";

export const metadata: Metadata = {
  title: "Iskolarium — Expanding Access, Opening Opportunities",
  description:
    "Discover verified Philippine scholarships, academic grants, and financial assistance matched with transparent hybrid scoring.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#f8fafc",
};

const preloadScript = `(function(){try{var r=window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(!r&&sessionStorage.getItem('iskolarium_loaded')!=='true'){document.documentElement.classList.add('is-preloading');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: preloadScript }} />
        <style>{`html:not(.is-preloading) #iskolarium-preloader{display:none!important}html.is-preloading #app-shell{opacity:0}`}</style>
      </head>
      <body className="min-h-full flex flex-col font-sans antialiased text-[#0F172A] bg-[#F4F8FF] selection:bg-[#EFF6FF] selection:text-[#0A4DA2]">
        <LogoPreloader />
        <RouteProgressBar />
        <SmoothScroll>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#0A4DA2] focus:text-white focus:text-xs focus:font-semibold">
            Skip to main content
          </a>
          <div id="app-shell" className="flex-1 w-full flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 w-full flex flex-col focus:outline-none">
              <RouteTransition>{children}</RouteTransition>
            </main>
            <Footer />
          </div>
        </SmoothScroll>
      </body>
    </html>
  );
}
