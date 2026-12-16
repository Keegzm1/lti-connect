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
const sign = {
  kind: "sign",
  ticket: await ticket("Issue"),
  agree: true,
  signature: "Test Customer",
};
assert.equal(await call("pdf", sign), "LTI Connect - FINAL COPY");
assert.ok((await call("accept", sign)).done);
assert.ok((await call("accept", sign)).error);
assert.equal(await call("pdf"), "LTI Connect - ORIGINAL");
const pay = {
  kind: "pay",
  ticket: await ticket("Payment request"),
  agree: true,
};
assert.ok((await call("accept", pay)).done);
assert.equal(lead.data.balance, 120);
assert.ok((await call("accept", pay)).error);
console.log("Mocked delivery, OTP, signature, PDF and payment checks passed");
