export const library = [
  [
    "Are you ready to begin the best journey yet?",
    "Pack your dreams—we’ll handle the details.",
    "Your next great escape starts right here.",
    "Welcome aboard! Let’s turn 'someday' into a departure date.",
    "Discover a world of possibilities.",
  ],
  [
    "Drop your details here—we’re clearing you for takeoff.",
    "One quick upload away from paradise.",
    "Help us tailor your experience—send over your travel essentials.",
    "Paperwork today, paradise tomorrow.",
    "A few little details make for extraordinary experiences.",
    "Travel essentials sorted. Let the excitement build.",
  ],
  [
    "A world of experiences awaits you.",
    "Smooth sailing ahead—moving on to the next leg of your journey.",
    "Your dream experiences are officially taking shape.",
    "One step closer to out-of-office mode.",
    "You're moments away from something great.",
    "The best adventures begin with a decision.",
    "Great experiences are on the horizon.",
    "The excitement is building!",
  ],
  [
    "Final boarding call—your welcome pack is almost ready!",
    "Bags packed? Let’s do one final check before takeoff.",
    "The countdown is on—just a few final details left.",
    "Everything you need for the journey ahead.",
    "Your next chapter begins here.",
  ],
  [
    "Adventure officially awaits.",
    "Welcome aboard! A world of extraordinary experiences awaits you.",
    "You're all set! Let the adventures begin.",
    "Where will your next adventure take you?",
  ],
  [
    "Passports & paperwork now, cocktails on the beach later.",
    "Next stop: locking in your itinerary.",
    "Smooth sailing ahead—moving on to the next leg of your booking.",
    "Your dream trip is officially taking shape.",
    "Help us tailor your trip—send over your travel essentials.",
    "Final boarding call—your travel pack is almost ready!",
    "Cleared for takeoff—have the trip of a lifetime!",
    "You’re all set! Adventure officially awaits.",
    "Itinerary locked. Time to switch on your out-of-office.",
    "Wheels up! Everything is handled—just enjoy the journey.",
  ],
];
const [a, b, c, d, e] = library;
export const phrases = {
  welcome: [a[0], "Preparing your secure customer portal…", a[2], 1],
  profile: [a[1], "Preparing your customer profile…", "Welcome aboard!", 1],
  verify: [b[4], "Securely verifying your details…", a[3], 2],
  meeting: [a[4], "Preparing your virtual meeting…", c[7], 1],
  membership: [c[0], "Preparing your membership information…", c[1], 3],
  contract: [c[2], "Preparing your membership agreement…", c[3], 3],
  submit: [c[4], "Securely finalising your membership agreement…", c[5], 3],
  payment: [d[1], "Preparing your secure payment…", d[2], 4],
  confirm: [c[6], "Confirming your payment…", c[7], 3],
  pack: [d[0], "Preparing your welcome pack…", d[3], 4],
  complete: [
    e[0],
    "Checking your membership status…",
    "Welcome to Leisure Travel International.",
    5,
  ],
  documents: [b[1], "Securely submitting your documents…", b[3], 2],
  upload: [b[0], "Securely uploading your documents…", b[5], 2],
  request: [b[2], "Opening your document checklist…", d[4], 2],
  invitation: [a[2], "Preparing your invitation…", a[3], 1],
  onboarding: [e[1], "Opening your membership…", e[2], 5],
  next: [e[3], "Opening your membership details…", d[4], 5],
} as const;
export type Stage = keyof typeof phrases;
export function line(copy: any, stage: Stage, success = false) {
  const k = stage + (success ? "Done" : "");
  return copy?.[k] ?? phrases[stage][success ? 2 : 0];
}
export const types = [
  "Bank statement",
  "Proof of payment",
  "Proof of income",
  "Bank account confirmation letter",
  "Identity document",
  "Passport",
  "Proof of address",
  "Supporting agreements",
  "Custom",
];
export function department(type: string) {
  return types.slice(0, 4).includes(type) ? "finance" : "compliance";
}
export function status(q: any) {
  if (q.revoked) return "Revoked";
  if (
    q.items.every(
      (i: any) => i.state === "Approved" || (!i.required && !i.state),
    ) &&
    q.final
  )
    return "Approved";
  if (Date.parse(q.expires) <= Date.now()) return "Expired";
  for (const v of ["Resubmission required", "Rejected", "Under review"])
    if (q.items.some((i: any) => i.state === v)) return v;
  if (q.final)
    return q.items.some((i: any) => i.state === "Approved")
      ? "Under review"
      : "Submitted";
  if (q.items.some((i: any) => i.count)) return "Partially submitted";
  return q.opened ? "Opened" : q.sent ? "Sent" : "Requested";
}
export function blocked(q: any) {
  return q.items.some((i: any) => i.required && i.state !== "Approved");
}
