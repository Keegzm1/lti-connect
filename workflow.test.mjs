import assert from "node:assert/strict";
Object.assign(process.env, {
  DEMO_PROJECT_URL: "http://localhost",
  NODE_ENV: "production",
  VERCEL_URL: "demo.example",
  LTI_DEMO: "true",
  VERCEL_ENV: "preview",
  LTI_SECRET: "x".repeat(32),
  APP_URL: "http://localhost",
  SUPABASE_URL: "http://localhost",
  SUPABASE_ANON_KEY: "local",
  LTI_PREVIEW_WORKER_PASSWORD: "local",
});
const { POST } = await import("./app/api/route.ts");
const user = { id: crypto.randomUUID() },
  id = crypto.randomUUID();
let lead = {
  id,
  revision: 0,
  secrets: {},
  data: {
    name: "Test Customer",
    channel: "Email",
    interest: crypto.randomUUID(),
    history: [],
    consultations: [],
  },
};
global.fetch = async (input, init) => {
  const path = new URL(input.url || input).pathname.split("/").pop();
  if (path === "token")
    return Response.json({
      access_token: "worker",
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: "local",
      user,
    });
  if (path === "preview_request") {
    const { operation, payload: item } = JSON.parse(init.body);
    if (operation === "Read") return Response.json(lead);
    lead = { ...item, revision: item.revision + 1 };
    return new Response(null, { status: 204 });
  }
  return Response.json(
    {
      user,
      leads: lead,
      staff: { demo: true, role: "rep", enabled: true },
      settings: { company: "LTI" },
      packages: { data: { price: 200, active: true } },
    }[path],
  );
};
async function call(op, props = {}) {
  const r = await POST(
    new Request("http://localhost/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer local",
      },
      body: JSON.stringify({ id, op, revision: lead.revision, ...props }),
    }),
  );
  if (r.headers.get("content-type").includes("pdf")) {
    const bytes = await r.arrayBuffer();
    assert.ok(bytes.byteLength > 500);
    const { PDFDocument } = await import("pdf-lib");
    return (await PDFDocument.load(bytes)).getTitle();
  }
  return r.json();
}
assert.ok((await call("Issue", { method: "Transfer" })).error);
const { message } = await call("Send code");
assert.match(message, /\d{6}/);
assert.ok((await call("Send code")).error);
assert.ok((await call("Verify", { code: "bad" })).error);
assert.equal(lead.secrets.otp.tries, 1);
assert.ok(!(await call("Verify", { code: message.match(/\d{6}/)[0] })).error);
const ticket = async (op) =>
  (await call(op, { method: "Transfer", amount: 80 })).message.split("/").pop();
const success = async (op, body = {}) => {
  const r = await call(op, body);
  assert.ok(!r.error, op + ": " + r.error);
  return r;
};
await success("Draft", { method: "DebiCheck" });
assert.equal(await call("pdf"), "LTI Connect - DRAFT");
await success("Cancel");
assert.equal(await call("pdf", { archive: 0 }), "LTI Connect - VOID");
await success("Prepare", { method: "Transfer" });
await success("Replace");
assert.equal(await call("pdf", { archive: 1 }), "LTI Connect - SUPERSEDED");
assert.ok(
  (await call("Consultation", { when: new Date().toISOString(), attach: true }))
    .error,
);
await success("Consultation", {
  when: new Date().toISOString(),
  consent: true,
  attach: true,
  summary: "Discussed holidays.",
});
const sign = {
  kind: "sign",
  ticket: await ticket("Issue"),
  agree: true,
  ack: true,
  signature: "Test Customer",
  initials: "TC",
};
assert.ok((await call("view", sign)).locked);
assert.ok((await call("pdf", sign)).error);
assert.ok((await call("accept", sign)).error);
const access = await success("accessCode", sign);
assert.ok((await call("unlock", { ...sign, code: "bad" })).error);
lead.secrets.v2_sign.challenge.until = Date.now() - 1;
assert.ok((await call("unlock", { ...sign, code: access.code })).error);
lead.secrets.v2_sign.last -= 31000;
const sms = await success("accessCode", sign);
sign.proof = (await success("unlock", { ...sign, code: sms.code })).proof;
assert.equal(await call("pdf", sign), "LTI Connect - FINAL COPY");
const signed = await success("accept", sign);
assert.ok(signed.done && signed.receipt);
assert.ok((await call("accept", sign)).error);
assert.ok((await call("Replace")).error);
assert.equal(await call("pdf"), "LTI Connect - ORIGINAL");
assert.equal(await call("pdf", { archive: 2 }), "LTI Connect - FINAL COPY");
const pay = {
  kind: "pay",
  ticket: await ticket("Payment request"),
  agree: true,
};
await success("reject", pay);
assert.equal(lead.data.balance, 200);
pay.ticket = await ticket("Payment request");
await success("accept", pay);
assert.equal(lead.data.balance, 120);
assert.ok((await call("accept", pay)).error);
const mandate = {
  kind: "mandate",
  agree: true,
  ticket: await ticket("Mandate request"),
};
await success("expire", mandate);
assert.equal(lead.data.mandate, "Expired");
mandate.ticket = await ticket("Mandate request");
await success("bank", mandate);
await success("accept", mandate);
await success("Generate pack", {
  items: ["Meeting recording", "Meeting transcription"],
});
assert.ok(lead.data.pack.includes("Signed membership agreement"));
assert.ok(lead.data.pack.includes("Meeting recording"));
const pack = { kind: "pack", ticket: await ticket("Send pack") };
assert.equal(await call("packPdf", pack), "LTI Connect - ORIGINAL");
assert.ok(!lead.data.closed);
pay.ticket = (await success("Payment request", { amount: 120 })).message
  .split("/")
  .pop();
await success("accept", pay);
assert.ok(lead.data.closed);
assert.equal(
  lead.data.communications.at(-1).type,
  "Sales closure notification",
);
console.log(
  "Document states, OTP expiry and proofs, consent, signing, payments, mandates, delivery and closure passed",
);
const before = JSON.stringify(lead.data.contract);
assert.ok((await call("Edited", { name: "Changed" })).error);
assert.equal(JSON.stringify(lead.data.contract), before);
lead = {
  id,
  revision: 0,
  secrets: {},
  data: {
    name: "Test Customer",
    verified: new Date().toISOString(),
    interest: crypto.randomUUID(),
    history: [],
    consultations: [],
  },
};
const correct = { kind: "sign", ticket: await ticket("Issue") };
const challenge = await success("accessCode", correct);
const unlocked = await success("unlock", { ...correct, code: challenge.code });
await success("correction", {
  ...correct,
  proof: unlocked.proof,
  reason: "Address",
});
assert.ok((await call("view", correct)).error);
await success("Replace");
assert.equal(await call("pdf", { archive: 0 }), "LTI Connect - SUPERSEDED");
console.log(
  "Correction requests revoke signing access and preserve the superseded version",
);
