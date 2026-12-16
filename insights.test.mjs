import assert from "node:assert/strict";
import {
  facets,
  attention,
  overdue,
  matchRecord,
  phone,
} from "./app/insights.ts";
const row = {
  id: "abcde123-4567",
  owner_id: "rep",
  created_at: "2024-03-01",
  data: {
    name: "Casey Example",
    verified: true,
    mobile: "+27821112222",
    alternative: "0731112222",
    email: "casey@example.org",
    identity: "ID-654321",
    passport: "PP-123123",
    address: "14 Long Road",
    suburb: "Green Point",
    postalCode: "8005",
    source: "Web",
    interest: "p",
    documents: [
      { key: "doc-001", items: [{ required: true }], deadline: "2024-05-05" },
    ],
    consultations: [
      { id: "meeting-1", when: "2024-03-03", outcome: "Completed" },
    ],
    history: [{ reference: "pay-987", date: "2024-04-04" }],
    contract: { signed: "2024-04-01", reference: "contract-777" },
  },
};
for (const q of [
  "Case",
  "example",
  "Casey Example",
  "082 111 2222",
  "+27 (73) 111-2222",
  "casey@",
  "ID-654321",
  "pp-123123",
  "long r",
  "green",
  "8005",
  "LTI-ABCDE123",
  "CUS-abcde123",
  "MEM-ABCDE123",
  "contract-777",
  "pay-987",
  "doc-001",
  "meeting-1",
])
  assert.ok(matchRecord(row, q, "", true).length, q);
for (const q of ["ID-654", "PP-123", "unknown"])
  assert.equal(matchRecord(row, q, "", true).length, 0);
assert.equal(phone("082 111 2222"), phone("+27821112222"));
const filters = facets(row, {
  staff: [
    { id: "rep", name: "R", team: "West" },
    { role: "manager", enabled: true, team: "West", name: "M" },
  ],
  packages: [{ id: "p", data: { name: "Coastal" } }],
});
assert.deepEqual(filters.Manager, ["M"]);
assert.deepEqual(filters.Membership, ["Coastal"]);
assert.deepEqual(filters["Last contact"], ["2024-03-03"]);
assert.ok(attention(row) && overdue(row));
row.data.closed = true;
assert.ok(!attention(row) && !overdue(row));
console.log(
  "Search fields, phone formats, exact identification, manager, contact and overdue rules passed",
);

assert.equal(matchRecord(row, "ID-654321").length, 0);
assert.ok(matchRecord(row, "Taylor", "Taylor Demo").length);
