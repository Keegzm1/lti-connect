import { blocked, status } from "./experience.ts";
export const ref = (id: string) => id.slice(0, 8).toUpperCase();
export const phone = (s: string) =>
  String(s || "")
    .replace(/\D/g, "")
    .replace(/^00/, "")
    .replace(/^0(?=\d{9}$)/, "27");
export const date = (s: string) => s?.slice(0, 10) || "None";
export function contact(d: any) {
  return [
    d.lastContact,
    ...(d.communications || []).map((c: any) => c.date),
    ...(d.consultations || [])
      .filter((m: any) => ["Completed", "Closed"].includes(m.outcome))
      .map((m: any) => m.when),
  ]
    .filter(Boolean)
    .sort()
    .at(-1);
}
export function overdue(l: any, days = 7) {
  const d = l.data;
  return (
    !d.closed &&
    (Date.parse(contact(d) || l.created_at) < Date.now() - days * 86400000 ||
      d.documents?.some(
        (q: any) => blocked(q) && Date.parse(q.deadline) < Date.now(),
      ) ||
      d.consultations?.some(
        (m: any) =>
          m.outcome === "Scheduled" && Date.parse(m.when) < Date.now(),
      ))
  );
}
export function attention(l: any, days = 7) {
  const d = l.data;
  return (
    !d.closed &&
    (overdue(l, days) ||
      !l.owner_id ||
      d.correction ||
      d.documents?.some(
        (q: any) =>
          ["Rejected", "Expired", "Resubmission required", "Revoked"].includes(
            status(q),
          ) && blocked(q),
      ) ||
      ["Failed", "Cancelled"].includes(d.payment))
  );
}
export function facets(l: any, app: any) {
  const d = l.data,
    people = [...app.staff, ...(app.calendar?.directory || [])],
    rep = people.find((s) => s.id === l.owner_id),
    team = rep?.team;
  return {
    Representative: [rep?.name || (l.owner_id ? "Assigned" : "Unassigned")],
    Team: [team || "—"],
    Manager: [
      ...new Set(
        people
          .filter(
            (s) => team && s.enabled && s.role === "manager" && s.team === team,
          )
          .map((s) => s.name),
      ),
    ],
    Status: [d.status],
    "Sales stage": [stageName(d)],
    "Outstanding documents": [d.documents?.some(blocked) ? "Yes" : "No"],
    "Follow-up date": [date(nextAction(d))],
    Source: [d.source],
    "Date created": [date(l.created_at)],
    "Last contact": [date(contact(d))],
    Membership: [
      d.contract?.package?.name ||
        app.packages.find((p: any) => p.id === d.interest)?.data.name,
    ],
    Documents: d.documents?.map(status) || [],
    Contract: [d.contract?.state],
    Payment: [d.payment],
  };
}
export function matchRecord(
  l: any,
  query: string,
  rep = "",
  sensitive = false,
) {
  const d = l.data,
    q = query.trim().toLowerCase(),
    r = ref(l.id);
  if (!q) return [];
  const has = (...values: any[]) =>
    values.some((s) => s && String(s).toLowerCase().includes(q));
  const exact =
    sensitive &&
    [
      d.identity,
      d.identityNumber,
      d.idNumber,
      d.passport,
      d.passportNumber,
    ].some((v) => v && v.toLowerCase() === q);
  const base =
    exact ||
    has(
      rep,
      d.name,
      d.email,
      d.address,
      d.suburb,
      d.postalCode,
      l.id,
      "LTI-" + r,
      d.leadReference,
      d.customerReference,
      d.membershipNumber,
      d.verified && "CUS-" + r,
      d.contract?.signed && "MEM-" + r,
    ) ||
    (/^[+()\d .-]+$/.test(q) &&
      phone(q).length >= 3 &&
      [d.mobile, d.alternative, d.telephone].some((n) =>
        phone(n).includes(phone(q)),
      ));
  const matches: any[] = [];
  function add(type: string, id: string, detail: string) {
    if (base || has(id, detail)) matches.push({ type, id, detail, exact });
  }
  add("Lead", l.id, "LTI-" + r);
  if (d.verified)
    add(
      "Customer",
      l.id,
      "CUS-" + r + (d.contract?.signed ? " · MEM-" + r : ""),
    );
  if (d.contract)
    add("Contract", d.contract.reference || l.id, d.contract.state);
  for (const m of d.consultations || [])
    if (m.id) add("Meeting", m.id, "M-" + ref(m.id) + " · " + date(m.when));
  for (const p of d.history || []) add("Payment", p.reference, date(p.date));
  if (d.balance > 0 && base) add("Payment", l.id, "Balance outstanding");
  for (const x of d.documents || [])
    add("Document", x.key, ref(x.key) + " · " + status(x));
  return matches;
}
export function stageName(d: any) {
  return d.closed
    ? "Completed"
    : d.contract?.signed
      ? "Onboarding"
      : d.contract
        ? "Agreement"
        : d.consultations?.length
          ? "Consultation"
          : d.verified
            ? "Verified"
            : "Prospect";
}
export function nextAction(d: any) {
  return [
    ...(d.consultations || [])
      .filter((m: any) => ["Scheduled", "Follow up"].includes(m.outcome))
      .map((m: any) => m.when),
    ...(d.documents || []).filter(blocked).map((q: any) => q.deadline),
    d.followUp,
  ]
    .filter(Boolean)
    .sort()[0];
}
