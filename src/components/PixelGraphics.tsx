import React from "react";

// Pixel art sunflower as illustrated in image_16.png (pure vector/pixel rendering, 0 emojis)
export function PixelSunflower({ className = "w-16 h-20" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 40"
      className={className}
      shapeRendering="crispEdges"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Flower center - dark brown pixels */}
      <rect x="13" y="10" width="6" height="6" fill="#4a2e12" />
      <rect x="14" y="11" width="4" height="4" fill="#6d441a" />
      <rect x="15" y="12" width="2" height="2" fill="#321c08" />

      {/* Petals - golden yellow/orange pixel ring */}
      <rect x="13" y="7" width="6" height="3" fill="#f59e0b" />
      <rect x="14" y="8" width="4" height="2" fill="#fbbf24" />
      <rect x="13" y="16" width="6" height="3" fill="#f59e0b" />
      <rect x="14" y="16" width="4" height="2" fill="#d97706" />

      <rect x="10" y="10" width="3" height="6" fill="#f59e0b" />
      <rect x="11" y="11" width="2" height="4" fill="#fbbf24" />
      <rect x="19" y="10" width="3" height="6" fill="#f59e0b" />
      <rect x="19" y="11" width="2" height="4" fill="#d97706" />

      {/* Diagonal petals */}
      <rect x="10" y="8" width="3" height="3" fill="#fbbf24" />
      <rect x="19" y="8" width="3" height="3" fill="#fbbf24" />
      <rect x="10" y="15" width="3" height="3" fill="#d97706" />
      <rect x="19" y="15" width="3" height="3" fill="#d97706" />

      {/* Stem - green pixels */}
      <rect x="15" y="19" width="2" height="15" fill="#2d6a2f" />
      <rect x="16" y="20" width="1" height="14" fill="#3f9b42" />

      {/* Leaf Left */}
      <rect x="11" y="24" width="4" height="2" fill="#2d6a2f" />
      <rect x="12" y="23" width="3" height="2" fill="#3f9b42" />
      <rect x="10" y="25" width="2" height="2" fill="#204a22" />

      {/* Leaf Right */}
      <rect x="17" y="27" width="4" height="2" fill="#2d6a2f" />
      <rect x="17" y="26" width="3" height="2" fill="#3f9b42" />
      <rect x="20" y="28" width="2" height="2" fill="#204a22" />

      {/* Soil / grass base */}
      <rect x="13" y="34" width="6" height="2" fill="#204a22" />
      <rect x="11" y="35" width="10" height="2" fill="#173519" />
    </svg>
  );
}

// Pixel art laptop resting on grass as graphical anchor (image_14.png)
export function PixelLaptopIllustration({ className = "w-full max-w-sm" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 110"
      className={className}
      shapeRendering="crispEdges"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Laptop Screen Outer Bezel */}
      <rect x="42" y="12" width="76" height="52" fill="#1e293b" />
      <rect x="44" y="14" width="72" height="48" fill="#334155" />
      {/* Screen Inner Display (Sky Blue Pixel Landscape reflecting clouds) */}
      <rect x="46" y="16" width="68" height="44" fill="#38bdf8" />
      <rect x="46" y="28" width="68" height="32" fill="#60a5fa" />
      {/* Pixel cloud on screen */}
      <rect x="54" y="22" width="14" height="6" fill="#ffffff" />
      <rect x="50" y="26" width="22" height="8" fill="#ffffff" />
      <rect x="80" y="20" width="18" height="8" fill="#ffffff" />
      <rect x="76" y="26" width="28" height="10" fill="#ffffff" />
      <rect x="82" y="36" width="16" height="4" fill="#e0f2fe" />

      {/* Screen Hinge */}
      <rect x="40" y="64" width="80" height="4" fill="#0f172a" />
      <rect x="74" y="64" width="12" height="3" fill="#64748b" />

      {/* Laptop Keyboard Base (Isometric angled perspective) */}
      <polygon
        points="40,66 120,66 138,88 22,88"
        fill="#94a3b8"
        shapeRendering="geometricPrecision"
      />
      <polygon
        points="43,67 117,67 134,86 26,86"
        fill="#cbd5e1"
        shapeRendering="geometricPrecision"
      />
      {/* Trackpad */}
      <rect x="70" y="78" width="20" height="7" fill="#64748b" opacity="0.6" />
      {/* Keyboard grid lines */}
      <rect x="48" y="69" width="64" height="7" fill="#475569" opacity="0.5" />

      {/* Base thickness */}
      <polygon
        points="22,88 138,88 138,91 22,91"
        fill="#475569"
        shapeRendering="geometricPrecision"
      />

      {/* Grass patches around base */}
      <rect x="18" y="89" width="3" height="6" fill="#2d6a2f" />
      <rect x="22" y="87" width="4" height="8" fill="#3f9b42" />
      <rect x="28" y="88" width="3" height="7" fill="#2d6a2f" />
      <rect x="132" y="87" width="4" height="8" fill="#3f9b42" />
      <rect x="138" y="89" width="4" height="6" fill="#2d6a2f" />
      <rect x="144" y="90" width="3" height="5" fill="#48bb78" />
    </svg>
  );
}

// Uneven Pixel Grass Divider border (image_15.png, image_16.png)
export function PixelGrassDivider() {
  return (
    <div className="w-full overflow-hidden leading-none select-none pointer-events-none" aria-hidden="true">
      <svg
        viewBox="0 0 1200 32"
        preserveAspectRatio="none"
        className="w-full h-8 block"
        shapeRendering="crispEdges"
      >
        {/* Background grass jagged silhouette transitioning to off-white canvas below */}
        <path
          d="
            M0,32 L0,16 
            L12,16 L12,8 L16,8 L16,14 L24,14 L24,6 L28,6 L28,16 L36,16 L36,10 L40,10 L40,18 L52,18 L52,4 L56,4 L56,16 L68,16 L68,12 L72,12 L72,18
            L84,18 L84,8 L88,8 L88,16 L100,16 L100,6 L104,6 L104,14 L116,14 L116,10 L120,10 L120,18
            L136,18 L136,4 L140,4 L140,16 L152,16 L152,8 L156,8 L156,18 L168,18 L168,12 L172,12 L172,18
            L188,18 L188,6 L192,6 L192,16 L204,16 L204,10 L208,10 L208,18 L224,18 L224,4 L228,4 L228,16
            L244,16 L244,8 L248,8 L248,18 L264,18 L264,6 L268,6 L268,16 L284,16 L284,10 L288,10 L288,18
            L304,18 L304,4 L308,4 L308,16 L324,16 L324,8 L328,8 L328,18 L344,18 L344,6 L348,6 L348,16
            L364,16 L364,10 L368,10 L368,18 L384,18 L384,4 L388,4 L388,16 L404,16 L404,8 L408,8 L408,18
            L424,18 L424,6 L428,6 L428,16 L444,16 L444,10 L448,10 L448,18 L464,18 L464,4 L468,4 L468,16
            L484,16 L484,8 L488,8 L488,18 L504,18 L504,6 L508,6 L508,16 L524,16 L524,10 L528,10 L528,18
            L544,18 L544,4 L548,4 L548,16 L564,16 L564,8 L568,8 L568,18 L584,18 L584,6 L588,6 L588,16
            L604,16 L604,10 L608,10 L608,18 L624,18 L624,4 L628,4 L628,16 L644,16 L644,8 L648,8 L648,18
            L664,18 L664,6 L668,6 L668,16 L684,16 L684,10 L688,10 L688,18 L704,18 L704,4 L708,4 L708,16
            L724,16 L724,8 L728,8 L728,18 L744,18 L744,6 L748,6 L748,16 L764,16 L764,10 L768,10 L768,18
            L784,18 L784,4 L788,4 L788,16 L804,16 L804,8 L808,8 L808,18 L824,18 L824,6 L828,6 L828,16
            L844,16 L844,10 L848,10 L848,18 L864,18 L864,4 L868,4 L868,16 L884,16 L884,8 L888,8 L888,18
            L904,18 L904,6 L908,6 L908,16 L924,16 L924,10 L928,10 L928,18 L944,18 L944,4 L948,4 L948,16
            L964,16 L964,8 L968,8 L968,18 L984,18 L984,6 L988,6 L988,16 L1004,16 L1004,10 L1008,10 L1008,18
            L1024,18 L1024,4 L1028,4 L1028,16 L1044,16 L1044,8 L1048,8 L1048,18 L1064,18 L1064,6 L1068,6 L1068,16
            L1084,16 L1084,10 L1088,10 L1088,18 L1104,18 L1104,4 L1108,4 L1108,16 L1124,16 L1124,8 L1128,8 L1128,18
            L1144,18 L1144,6 L1148,6 L1148,16 L1164,16 L1164,10 L1168,10 L1168,18 L1184,18 L1184,4 L1188,4 L1188,16 L1200,16
            L1200,32 Z
          "
          fill="#faf8f2"
        />
        {/* Pixel Grass blades edge overlay in deep green */}
        <path
          d="
            M12,16 L16,8 L20,16 M24,14 L28,6 L32,16 M52,18 L56,4 L60,18 M84,18 L88,8 L92,18
            M136,18 L140,4 L144,18 M188,18 L192,6 L196,18 M224,18 L228,4 L232,18 M264,18 L268,6 L272,18
            M304,18 L308,4 L312,18 M344,18 L348,6 L352,18 M384,18 L388,4 L392,18 M424,18 L428,6 L432,18
            M464,18 L468,4 L472,18 M504,18 L508,6 L512,18 M544,18 L548,4 L552,18 M584,18 L588,6 L592,18
            M624,18 L628,4 L632,18 M664,18 L668,6 L672,18 M704,18 L708,4 L712,18 M744,18 L748,6 L752,18
            M784,18 L788,4 L792,18 M824,18 L828,6 L832,18 M864,18 L868,4 L872,18 M904,18 L908,6 L912,18
            M944,18 L948,4 L952,18 M984,18 L988,6 L992,18 M1024,18 L1028,4 L1032,18 M1064,18 L1068,6 L1072,18
            M1104,18 L1108,4 L1112,18 M1144,18 L1148,6 L1152,18 M1184,18 L1188,4 L1192,18
          "
          stroke="#2d6a2f"
          strokeWidth="2"
          fill="none"
        />
      </svg>
    </div>
  );
}

