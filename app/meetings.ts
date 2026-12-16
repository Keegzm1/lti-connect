export const meetingTypes = [
  "Discovery",
  "Consultation",
  "Membership review",
  "Follow-up",
  "Contract review",
];
export const providers = [
  "LTI Room",
  "Teams",
  "Zoom",
  "Google Meet",
  "Phone",
  "In person",
];
export const outcomes = [
  "Scheduled",
  "Completed",
  "No-show",
  "Cancelled",
  "Follow up",
  "Closed",
];
export const confirmations = ["Pending", "Confirmed", "Declined"];
export type Meeting = {
  id: string;
  host: string;
  when: string;
  duration: number;
  type: string;
  platform: string;
  outcome: string;
  confirmation: string;
  notes: string;
  summary: string;
  followup: string;
  consent: boolean;
  attached: boolean;
  recorded: string;
  joined?: string;
  changes?: {
    at: string;
    action: string;
    from?: string;
    previousHost?: string;
  }[];
  external?: { provider: string; eventId: string };
};
export function normalizeMeeting(
  m: Partial<Meeting>,
  owner: string,
  id: string,
): Meeting {
  return {
    duration: 30,
    platform: "LTI Room",
    type: "Consultation",
    confirmation: "Pending",
    outcome: "Scheduled",
    notes: "",
    summary: "",
    followup: "",
    consent: false,
    attached: false,
    recorded: "",
    when: "",
    ...m,
    host: m.host || owner,
    id: m.id || id,
  };
}
export const start = (m: Meeting) => Date.parse(m.when);
export const end = (m: Meeting) => start(m) + m.duration * 60000;
export const overlaps = (a: Meeting, b: Meeting) =>
  a.id !== b.id &&
  a.host === b.host &&
  a.outcome === "Scheduled" &&
  b.outcome === "Scheduled" &&
  start(a) < end(b) &&
  start(b) < end(a);
export function editMeeting(
  input: any,
  owner: string,
  existing?: Meeting,
  privileged = false,
) {
  const now = new Date().toISOString();
  const m = normalizeMeeting(existing || {}, owner, crypto.randomUUID());
  if (
    existing &&
    existing.outcome !== "Scheduled" &&
    existing.outcome !== "Follow up"
  )
    throw Error("This appointment is closed.");
  const text = (v: unknown) =>
    typeof v === "string" ? v.trim().slice(0, 1200) : "";
  const next = {
    ...m,
    when: new Date(input.when ?? m.when).toISOString(),
    duration: Number(input.duration ?? m.duration),
    host: input.host ?? m.host,
    type: input.type ?? m.type,
    platform: input.platform ?? m.platform,
    outcome: input.outcome ?? m.outcome,
    confirmation: input.confirmation ?? m.confirmation,
    notes: text(input.notes ?? m.notes),
    summary: text(input.summary ?? m.summary),
    followup: text(input.followup ?? m.followup),
    consent: input.consent === undefined ? m.consent : !!input.consent,
    attached: input.attach === undefined ? m.attached : !!input.attach,
    recorded: now,
    changes: [...(m.changes || [])],
  };
  if (
    !Number.isInteger(next.duration) ||
    next.duration < 5 ||
    next.duration > 480 ||
    !meetingTypes.includes(next.type) ||
    !providers.includes(next.platform) ||
    !outcomes.slice(0, -1).includes(next.outcome) ||
    !confirmations.includes(next.confirmation)
  )
    throw Error("Check the meeting duration, type and status.");
  if (next.host !== m.host && !privileged)
    throw Error("A manager or administrator must transfer the meeting.");
  if (next.attached && !next.consent) throw Error("Consent required");
  if (existing && Date.parse(next.when) !== start(m)) {
    next.changes.push({ action: "Rescheduled", from: m.when, at: now });
    next.confirmation = "Pending";
    delete next.joined;
  }
  if (next.host !== m.host)
    next.changes.push({ action: "Transferred", previousHost: m.host, at: now });
  if (existing && next.outcome !== m.outcome)
    next.changes.push({ action: next.outcome, at: now });
  return next as Meeting;
}
