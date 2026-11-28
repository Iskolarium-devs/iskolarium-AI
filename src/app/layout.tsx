import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Link from "next/link";
import Image from "next/image";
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full scroll-smooth">
      <body className="min-h-full flex flex-col font-sans antialiased text-[#0F172A] bg-[#F4F8FF] selection:bg-[#EFF6FF] selection:text-[#0A4DA2]">
        <LogoPreloader />
        <RouteProgressBar />
        <SmoothScroll>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#0A4DA2] focus:text-white focus:text-xs focus:font-semibold"
          >
            Skip to main content
          </a>

          <div className="flex-1 w-full flex flex-col">
            <Navbar />

            <main id="main-content" tabIndex={-1} className="flex-1 w-full flex flex-col focus:outline-none">
              <RouteTransition>{children}</RouteTransition>
            </main>

          <footer
            className="relative z-10 w-full bg-white text-[#475569] border-t border-[#E2E8F0]"
            role="contentinfo"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#E2E8F0]">
                <div className="md:col-span-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center p-1.5 shrink-0">
                      <Image
                        src="/logo.png"
                        alt="Iskolarium Brand Icon"
                        width={24}
                        height={24}
                        className="object-contain w-6 h-6"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-display font-bold text-lg tracking-tight text-[#0A4DA2] leading-none">
                        Iskolarium
                      </span>
                      <span className="text-[11px] text-[#64748B] font-semibold tracking-wide mt-1">
                        Expanding Access, Opening Opportunities
                      </span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-[#475569] max-w-md leading-relaxed">
                    A centralized Philippine scholarship-matching platform built for clarity—structuring scattered bulletins into transparent GWA, income, and residency compatibility scores.
                  </p>
                  <div className="pt-1">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" aria-hidden="true" />
                      Verified Ingestion Pipeline Active
                    </span>
                  </div>
                </div>

                <div className="md:col-span-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-4">
                    Platform
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm">
                    <li>
                      <Link
                        href="/#how-it-works"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        How It Works
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/#scholarships-section"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Explore Scholarships
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/groups"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Announcement GCs
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/trackers"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Document Trackers
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="md:col-span-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-4">
                    Account
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm">
                    <li>
                      <Link
                        href="/login"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Log In
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/register"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Get Started
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/profile"
                        className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Eligibility Profile
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/admin/scholarships"
                        className="text-[#64748B] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium"
                      >
                        Admin Review Queue
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
                <p>© {new Date().getFullYear()} Iskolarium. All rights reserved.</p>
                <p>Built for Filipino scholars with transparent eligibility scoring.</p>
              </div>
            </div>
          </footer>
        </div>
        </SmoothScroll>
      </body>
    </html>
  );
}
