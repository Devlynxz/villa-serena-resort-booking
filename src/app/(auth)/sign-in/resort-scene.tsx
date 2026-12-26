import { isGoldenHour, isNight, mixHex, sceneColors, skyBody } from "@/lib/resort-scene";

// The resort by its pool, drawn at `hour` (0–24, business time). Decoration only: the page
// says the time and who is there in words.

const PALM_LEAVES = [
  [-172, 118, 21],
  [-146, 112, 20],
  [-112, 96, 17],
  [-74, 92, 17],
  [-40, 108, 19],
  [-12, 118, 21],
  [14, 112, 20],
  [166, 108, 20],
] as const;

function Palm({ x, scale, color, delay }: { x: number; scale: number; color: string; delay: number }) {
  return (
    <g transform={`translate(${x} 650) scale(${scale})`} fill={color}>
      <path d="M-7 0Q14-90 0-190L8-190Q26-88 9 0Z" />
      <g transform="translate(4 -190)">
        <g className="anim-sway" style={{ animationDelay: `-${delay}s` }}>
          {PALM_LEAVES.map(([angle, l, w]) => (
            <path key={angle} transform={`rotate(${angle})`} d={`M0 0Q${l * 0.45} ${-w * 1.9} ${l} ${w * 0.9}Q${l * 0.5} ${-w * 0.35} 0 0Z`} />
          ))}
          <circle r="7" />
        </g>
      </g>
    </g>
  );
}

function Sunshade({ x, scale, color, wood }: { x: number; scale: number; color: string; wood: string }) {
  return (
    <g transform={`translate(${x} 650) scale(${scale})`}>
      <path d="M-2 0V-62H2V0Z" fill={wood} />
      <path d="M-46-56Q0-96 46-56Z" fill={color} />
      <path d="M-34 0h62v-7h-40l-20-15-5 4 14 11h-11z" transform="translate(62 0)" fill={wood} />
    </g>
  );
}

const WINDOWS = [
  [244, 518, 36, 44],
  [302, 518, 36, 44],
  [360, 518, 36, 44],
  [244, 588, 56, 54],
  [340, 588, 56, 54],
  [608, 580, 44, 62],
  [676, 580, 44, 62],
  [962, 600, 68, 44],
] as const;
/** Window light lying on the pool: x, length. */
const REFLECTIONS = [
  [262, 120],
  [318, 90],
  [374, 120],
  [640, 80],
  [700, 80],
  [990, 60],
] as const;
/** Ripples: y, height, opacity, thickness. */
const RIPPLES = [
  [690, 5, 0.5, 3],
  [716, 7, 0.45, 3.5],
  [750, 10, 0.4, 4],
  [796, 14, 0.32, 5],
  [852, 19, 0.26, 6],
] as const;

function SkyBody({ body, x, y }: { body: "sun" | "moon"; x: number; y: number }) {
  return body === "sun" ? (
    <>
      <circle cx={x} cy={y} r="170" fill="url(#scene-halo)" />
      <circle cx={x} cy={y} r="50" fill="#fff0c9" />
    </>
  ) : (
    <>
      <circle cx={x} cy={y} r="110" fill="url(#scene-halo)" opacity=".3" />
      <path d={`M${x} ${y - 34}A34 34 0 1 0 ${x + 34} ${y}A26 26 0 0 1 ${x} ${y - 34}Z`} fill="#f6f2df" />
    </>
  );
}

export function ResortScene({ hour, className }: { hour: number; className?: string }) {
  const { skyTop, skyLow, hills, water } = sceneColors(hour);
  const night = isNight(hour);
  const golden = isGoldenHour(hour);
  const { body, x, y } = skyBody(hour);

  const wood = mixHex(hills, "#0b1024", night ? 0.35 : 0.3);
  const wall = night ? mixHex(wood, "#c9b489", 0.12) : mixHex(mixHex(wood, "#ffffff", 0.72), skyLow, 0.35);
  const roof = night ? wood : mixHex(wood, "#8a5a3c", 0.45);
  const deck = mixHex(wood, wall, night ? 0.15 : 0.6);
  const windows = night ? "#ffd98a" : golden ? "#ffe3a6" : mixHex(water, "#ffffff", 0.35);
  const canvas = night ? mixHex("#e48a3a", "#141c40", 0.6) : "#e48a3a";
  const green = night ? wood : mixHex(hills, "#1f5b45", 0.55);

  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="scene-sky" x2="0" y2="1">
          <stop stopColor={skyTop} />
          <stop offset=".72" stopColor={skyLow} />
        </linearGradient>
        <linearGradient id="scene-water" x2="0" y2="1">
          <stop stopColor={mixHex(water, skyLow, 0.35)} />
          <stop offset="1" stopColor={mixHex(water, "#0b2a3a", 0.25)} />
        </linearGradient>
        <radialGradient id="scene-halo">
          <stop stopColor="#ffe7ae" stopOpacity=".75" />
          <stop offset="1" stopColor="#ffe7ae" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#scene-sky)" />
      {night &&
        Array.from({ length: 54 }, (_, i) => (
          <circle key={i} cx={(i * 397) % 1440} cy={(i * 211) % 420} r={1 + (i % 3) * 0.6} fill="#fff" className="anim-twinkle" style={{ animationDelay: `-${i % 7}s` }} />
        ))}
      {/* On a phone the greeting runs across the whole sky, so the sun or moon waits low between the palms. */}
      <g className="max-md:hidden">
        <SkyBody body={body} x={x} y={y} />
      </g>
      <g className="md:hidden">
        <SkyBody body={body} x={1010} y={365} />
      </g>

      <path d="M0 540Q150 440 300 470Q420 380 560 330Q640 306 720 352Q880 440 1010 430Q1220 440 1440 520V700H0Z" fill={mixHex(hills, skyLow, 0.55)} />
      <path d="M0 590Q240 510 500 580T1020 565T1440 580V700H0Z" fill={mixHex(hills, skyLow, 0.28)} />
      <path d="M0 622Q80 560 160 604T330 600T520 610T700 600T900 612T1090 598T1290 606T1440 596V660H0Z" fill={green} />

      <g fill={wall}>
        <rect x="222" y="500" width="196" height="150" />
        <rect x="590" y="556" width="150" height="94" />
        <rect x="940" y="578" width="112" height="72" />
      </g>
      <path d="M192 504L320 418L448 504ZM548 566L665 462L782 566ZM910 586L996 512L1082 586Z" fill={roof} />
      <g fill={windows}>
        {WINDOWS.map(([wx, wy, width, height]) => (
          <rect key={`${wx}-${wy}`} x={wx} y={wy} width={width} height={height} rx="2" />
        ))}
      </g>
      <g stroke={roof} strokeWidth="5" fill="none">
        <path d="M216 572H424M216 572V546H424V572" />
        <path d="M250 546v26M284 546v26M318 546v26M352 546v26M386 546v26" strokeWidth="3" />
      </g>

      <Palm x={120} scale={1.12} color={green} delay={0} />
      <Palm x={500} scale={0.86} color={green} delay={1.3} />
      <Palm x={850} scale={1.2} color={green} delay={2.6} />
      <Palm x={1190} scale={1.34} color={green} delay={3.9} />
      <Palm x={1350} scale={0.98} color={green} delay={5.2} />
      <Sunshade x={466} scale={0.8} color={canvas} wood={wood} />
      <Sunshade x={800} scale={0.7} color={canvas} wood={wood} />

      <rect y="648" width="1440" height="16" fill={deck} />
      <rect y="664" width="1440" height="236" fill="url(#scene-water)" />
      {body === "sun" && (
        <>
          <ellipse cx={x} cy="680" rx="150" ry="16" fill="#fff0c9" opacity=".45" />
          <ellipse cx={x} cy="730" rx="90" ry="9" fill="#fff0c9" opacity=".4" />
        </>
      )}
      {(night || golden) &&
        REFLECTIONS.map(([rx, length], i) => (
          <g key={rx} opacity=".35">
            <path className="anim-twinkle" style={{ animationDelay: `-${i}s` }} d={`M${rx} 664l-8 ${length}h26l-6-${length}z`} fill={windows} />
          </g>
        ))}
      {RIPPLES.map(([ry, height, opacity, width], i) => (
        <g key={ry} className="anim-drift" style={{ animationDuration: `${16 - i * 1.5}s`, animationDirection: i % 2 ? "reverse" : undefined }}>
          <path
            d={`M-120 ${ry}${`q30-${height} 60 0t60 0`.repeat(14)}`}
            fill="none"
            stroke="#fff"
            strokeOpacity={night ? opacity * 0.4 : opacity}
            strokeWidth={width}
          />
        </g>
      ))}
    </svg>
  );
}
