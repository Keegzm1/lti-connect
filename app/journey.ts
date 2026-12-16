import { blocked } from "./experience.ts";
export function mark(c: any) {
  if (c.signed) return "ORIGINAL";
  return (
    (
      { Draft: "DRAFT", Cancelled: "VOID", Replaced: "SUPERSEDED" } as Record<
        string,
        string
      >
    )[c.state] || "FINAL COPY"
  );
}
export const communications: Record<string, string> = {
  "Customer registration OTP":
    "Share your six-digit registration code with your consultant. It expires in five minutes.",
  "Meeting invitation":
    "Join your travel consultation using your private meeting link.",
  "Meeting reminder":
    "Your travel consultation is coming up. Please use your secure meeting link.",
  "Secure contract delivery":
    "Review your membership agreement using your private link. You will need a separate verification code.",
  "Contract access OTP":
    "Enter this private six-digit code in your portal within five minutes. Never share it with a representative.",
  "Payment request":
    "Review the requested amount before confirming the simulated payment. No funds will move.",
  "DebiCheck mandate request":
    "Review the illustrative monthly collection. No bank account is needed.",
  "Signature confirmation":
    "Your signed demonstration agreement is saved. Check your journey for any remaining steps.",
  "Welcome pack delivery":
    "Your travel documents are ready. Open your private welcome pack link.",
  "Sales closure notification":
    "All required steps are complete. Your travel membership is ready.",
};
export const mandatory = [
  "Welcome letter",
  "Signed membership agreement",
  "Terms and conditions",
  "Payment schedule",
  "Electronic signature certificate",
  "Cancellation information",
];
export const recording =
  "Customer requested package details. Consultant reviewed benefits, payment terms and next steps.";
export function packChoices(d: any) {
  const meeting = d.consultations?.some((c: any) => c.consent && c.attached);
  return [
    ...mandatory,
    "Membership certificate",
    "Membership benefits guide",
    ...(d.history?.length ? ["Payment confirmation"] : []),
    ...(d.mandate === "Approved" ? ["DebiCheck mandate confirmation"] : []),
    ...(meeting ? ["Meeting recording", "Meeting transcription"] : []),
    ...(d.consultations?.length ? ["Meeting summary"] : []),
    "Additional supporting documents",
  ];
}
export function remaining(d: any) {
  return [
    ...(d.documents?.some(blocked) ? ["Approve required documents"] : []),
    ...(!d.contract?.signed ? ["Sign agreement"] : []),
    ...(d.balance > 0 ? ["Settle balance"] : []),
    ...((d.contract?.methodOfPayment === "DebiCheck" ||
      (d.mandate && d.mandate !== "None")) &&
    d.mandate !== "Approved"
      ? ["Approve mandate"]
      : []),
    ...(!d.packSent ? ["Receive welcome pack"] : []),
  ];
}
export function packText(d: any) {
  const c = d.contract,
    p = c.package;
  return {
    "Welcome letter":
      "Welcome to Leisure Travel International, " +
      c.customer +
      ". Your journey starts here. " +
      (d.closed
        ? "Membership complete."
        : "Next steps: " + remaining(d).join(", ")),
    "Signed membership agreement": c.reference,
    "Membership certificate":
      c.customer +
      " | " +
      p.name +
      " | " +
      p.months +
      " months | " +
      (d.closed ? "Active" : "Pending completion"),
    "Terms and conditions": p.conditions + " / " + p.terms,
    "Membership benefits guide": p.description + " / " + p.benefits,
    "Payment confirmation": d.history
      ?.map((h: any) => h.date + " | R " + h.amount + " | " + h.reference)
      .join("\n"),
    "Payment schedule":
      "R " +
      p.price +
      " total / Deposit R " +
      p.deposit +
      " / R " +
      p.monthly +
      " monthly. " +
      p.terms +
      " / Balance R " +
      d.balance,
    "DebiCheck mandate confirmation":
      d.mandate + " | Simulated monthly collection R " + p.monthly,
    "Electronic signature certificate":
      "Demo only. No legal effect. " +
      c.signature +
      " | " +
      c.signed +
      " | " +
      (c.method || "Illustrative signature") +
      " | Initials: " +
      (c.initials || "N/A") +
      " | Acknowledgement: " +
      (c.consent ? "Yes" : "No") +
      " | Contact verified: " +
      (c.accessVerified || "Legacy simulation") +
      " | Seal: " +
      (c.seal || "Legacy record"),
    "Cancellation information":
      "Contact your consultant quoting " +
      c.reference +
      " to request cancellation. " +
      p.conditions,
    "Meeting recording":
      "Open the audio player in the secure welcome pack for the simulated recording.",
    "Meeting transcription": recording,
    "Meeting summary": d.consultations
      ?.map(
        (m: any) =>
          m.when +
          " / " +
          m.outcome +
          " / " +
          (m.summary || "Travel consultation"),
      )
      .join("\n"),
    "Additional supporting documents":
      "Travel preparation checklist: verify passport validity, entry requirements and insurance before booking.",
  } as Record<string, string>;
}
