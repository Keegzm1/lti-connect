import assert from "node:assert/strict";
import { collect, configure } from "./app/collect.ts";
import { remaining } from "./app/journey.ts";
import { status, line, phrases } from "./app/experience.ts";
const rep = { name: "Rep", role: "rep" },
  finance = { id: "F", role: "finance", name: "Reviewer" };
const row = {
  id: "L",
  finance_id: "F",
  data: {
    contract: { signed: true },
    balance: 0,
    packSent: true,
    payment: "Unverified",
  },
  secrets: {},
};
const now = Date.now(),
  later = (ms) => new Date(now + ms).toISOString(),
  ok = assert.ok;
let key, secret, proof;
function run(me, action, extra = {}) {
  const result = collect({
    row,
    me,
    sales: me === rep,
    ok,
    digest: String,
    now,
    date: later(0),
    origin: "https://demo.example",
    b: { key, secret, proof, action, ...extra },
  });
  if (result.link) [key, secret] = result.link.split("/").pop().split(".");
  if (result.proof) proof = result.proof;
  return result;
}
run(rep, "create", {
  deadline: later(86400000),
  expires: later(172800000),
  items: ["Bank statement", "Proof of payment"].map((type) => ({
    type,
    required: true,
  })),
});
const q = row.data.documents[0];
assert.equal(status(q), "Requested");
assert.throws(() => run(null, "open"));
run(rep, "send");
function login() {
  const { code } = run(null, "open");
  assert.equal(run(null, "verify", { code: "wrong" }).invalid, true);
  run(null, "verify", { code });
}
login();
assert.throws(() => run(null, "upload", { index: 0, sample: "raw" }));
run(null, "upload", { index: 0, sample: "PDF" });
assert.equal(status(q), "Partially submitted");
assert.throws(() => run(null, "submit"));
run(null, "upload", { index: 1, sample: "Image" });
run(null, "submit");
assert.equal(status(q), "Submitted");
assert.throws(() => run(rep, "inspect", { index: 0 }));
assert.throws(() => run({ ...finance, id: "other" }, "inspect", { index: 0 }));
run(finance, "Approved", { index: 0 });
const old = secret;
run(finance, "Rejected", { index: 1, note: "Internal" });
assert.throws(() => run(null, "open", { secret: old }));
run(finance, "Resubmission required", { index: 1 });
login();
run(null, "upload", { index: 1, sample: "PDF" });
run(null, "submit");
assert.equal(run(finance, "inspect", { index: 1 }).files.length, 2);
assert.ok(remaining(row.data).length);
run(finance, "Approved", { index: 1 });
assert.equal(status(q), "Approved");
assert.equal(remaining(row.data).length, 0);
assert.equal(row.data.payment, "Unverified");
q.expires = later(-1);
assert.throws(() => run(null, "open"), /expired/);
q.revoked = true;
assert.throws(() => run(null, "open"), /revoked/);
for (const stage in phrases)
  assert.notEqual(line({}, stage), line({}, stage, true));
const settings = configure(
  { stage: "documents", copy: { documents: "New", documentsDone: "" } },
  {},
  ok,
);
assert.equal(line(settings.copy, "documents"), "New");
assert.equal(line(settings.copy, "documents", true), "");
console.log(
  "Secure Collect, mandatory holds, replacement, privacy and stage copy passed",
);
