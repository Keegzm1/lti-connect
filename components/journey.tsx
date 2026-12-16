"use client";
import { useRef, useState, useId } from "react";
import { Check, Plane } from "lucide-react";
import { Button } from "./ui/button";
export const messages = {
  welcome: [
    "Let's begin your journey towards something extraordinary.",
    "Preparing your secure customer portal…",
  ],
  profile: [
    "Every great journey begins with a first step.",
    "Preparing your customer profile…",
  ],
  verify: [
    "Your next adventure is getting closer.",
    "Securely verifying your details…",
  ],
  meeting: [
    "Discover a world of possibilities.",
    "Preparing your virtual meeting…",
  ],
  membership: [
    "A world of experiences awaits you.",
    "Preparing your membership information…",
  ],
  contract: [
    "Your journey is one step closer.",
    "Opening your secure membership agreement…",
  ],
  submit: [
    "You're moments away from something great.",
    "Securely finalising your membership agreement…",
  ],
  payment: ["Your next adventure awaits.", "Preparing your secure payment…"],
  confirm: [
    "Taking another step towards unforgettable experiences.",
    "Confirming your payment…",
  ],
  pack: [
    "Getting everything ready for your journey.",
    "Preparing your welcome pack…",
  ],
  complete: [
    "Your journey starts here.",
    "Your membership onboarding is complete.",
  ],
};
export type Stage = keyof typeof messages;
export function JourneyLoader({
  stage,
  compact = false,
  light = false,
  success = false,
  error,
  retry,
}: {
  stage: Stage;
  compact?: boolean;
  light?: boolean;
  success?: boolean;
  error?: string;
  retry?: () => void;
}) {
  const name = useId().replace(/:/g, "");
  return (
    <div
      role={error ? "alert" : "status"}
      className={
        "journeyLoader " + (compact ? "small " : "") + (light ? "light " : "")
      }
    >
      <svg aria-label="LTI" viewBox="0 0 308 126">
        <defs>
          <linearGradient id={name}>
            <stop stopColor="#2296ff" />
            <stop offset=".52" stopColor={light ? "#11448a" : "white"} />
            <stop offset="1" stopColor="#64d5ff" />
          </linearGradient>
        </defs>
        {[
          "M12 12H42V88H101V114H12Z",
          "M88 12H204V39H161V114H131V39H88Z",
          "M226 12H295V36H276V90H295V114H226V90H245V36H226Z",
        ].map((d, i) => (
          <g key={i}>
            <path
              d={d}
              fill="currentColor"
              fillOpacity=".085"
              stroke="currentColor"
              strokeOpacity=".3"
            />
            <path
              d={d}
              className="trail"
              pathLength="100"
              stroke={"url(#" + name + ")"}
              strokeWidth="3"
              fill="none"
              style={{ animationDelay: -i * 0.48 + "s" }}
            />
          </g>
        ))}
      </svg>
      <h2>{messages[stage][0]}</h2>
      <span>{error || messages[stage][1]}</span>
      {success && <Check className="tick" />}
      {error && retry && <Button onClick={retry}>Try again</Button>}
    </div>
  );
}
export function OTP() {
  const [digits, change] = useState(Array(6).fill(""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  function fill(i: number, v: string) {
    const chars = v.replace(/\D/g, "").slice(0, 6);
    if (chars.length === 6) i = 0;
    const next = [...digits];
    next[i] = "";
    chars.split("").forEach((c, n) => {
      if (n + i < 6) next[i + n] = c;
    });
    change(next);
    boxes.current[Math.min(i + chars.length, 5)]?.focus();
  }
  return (
    <fieldset>
      <legend>Six-digit code</legend>
      <div className="otpFields">
        {digits.map((d, i) => (
          <input
            key={i}
            aria-label={"Digit " + (i + 1)}
            inputMode="numeric"
            type="tel"
            autoComplete={i ? "off" : "one-time-code"}
            required
            pattern="[0-9]"
            ref={(e) => {
              boxes.current[i] = e;
            }}
            value={d}
            onFocus={(e) => e.currentTarget.select()}
            onPaste={(e) => {
              e.preventDefault();
              fill(i, e.clipboardData.getData("text"));
            }}
            onChange={(e) => fill(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !d) boxes.current[i - 1]?.focus();
              if (e.key === "ArrowLeft") boxes.current[i - 1]?.focus();
              if (e.key === "ArrowRight") boxes.current[i + 1]?.focus();
            }}
          />
        ))}
      </div>
      <input type="hidden" name="code" value={digits.join("")} />
    </fieldset>
  );
}
export function Signature({ onSign }: { onSign: (x: any) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    lines = useRef<number[][][]>([]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      Math.max(
        0,
        Math.min(600, Math.round(((e.clientX - rect.left) * 600) / rect.width)),
      ),
      Math.max(
        0,
        Math.min(160, Math.round(((e.clientY - rect.top) * 160) / rect.height)),
      ),
    ];
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSign({
          ...Object.fromEntries(new FormData(e.currentTarget)),
          ack: true,
          agree: true,
          ink: lines.current,
        });
      }}
    >
      <label>
        Full name as shown
        <input name="signature" required autoComplete="name" />
      </label>
      <label>
        Initials
        <input name="initials" maxLength={12} required />
      </label>
      <div>Draw your signature or use the typed name above</div>
      <canvas
        ref={canvas}
        width={600}
        height={160}
        className="w-full border rounded-xl touch-none bg-white"
        aria-label="Optional signature"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          lines.current.push([point(e)]);
        }}
        onPointerMove={(e) => {
          if (
            !e.currentTarget.hasPointerCapture(e.pointerId) ||
            !lines.current.length
          )
            return;
          const a = lines.current.at(-1)!,
            p = point(e),
            q = a.at(-1)!,
            ctx = e.currentTarget.getContext("2d")!;
          ctx.strokeStyle = "#0c376a";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(q[0], q[1]);
          ctx.lineTo(p[0], p[1]);
          ctx.stroke();
          a.push(p);
        }}
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          canvas.current?.getContext("2d")?.clearRect(0, 0, 600, 160);
          lines.current = [];
        }}
      >
        Clear drawing
      </Button>
      <label>
        <input required type="checkbox" />I have reviewed my personal details,
        pricing and terms.
      </label>
      <label>
        <input required type="checkbox" />I consent to this simulated signature.
        This demonstration has no legal effect.
      </label>
      <Button>
        Sign &amp; Submit <Plane size={16} />
      </Button>
    </form>
  );
}
