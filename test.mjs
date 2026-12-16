import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;`);
await db.exec(readFileSync("schema.sql", "utf8"));
await db.exec(readFileSync("preview-access.sql", "utf8"));
await db.exec(readFileSync("upgrade-v02.sql", "utf8"));
await db.exec(readFileSync("calendar.sql", "utf8"));
await db.exec(readFileSync("collect.sql", "utf8"));
await db.exec(readFileSync("audit.sql", "utf8"));
const ids = Array.from({ length: 7 }, () => crypto.randomUUID());
for (const [i, id] of ids.entries()) {
  await db.query("insert into auth.users values($1)", [id]);
  await db.query("insert into staff(id,name,role,team) values($1,$2,$3,$4)", [
    id,
    "User " + i,
    ["rep", "rep", "manager", "admin", "finance", "compliance", "superadmin"][
      i
    ],
    i === 1 ? "B" : "A",
  ]);
}
const write = (i, action, item) =>
  db.query("select write_record($1,$2,$3)", [
    ids[i],
    action,
    JSON.stringify(item),
  ]);
const lead = { id: crypto.randomUUID(), owner_id: ids[0], data: {} };
await write(0, "Created", lead);
await write(1, "Created", {
  ...lead,
  id: crypto.randomUUID(),
  owner_id: ids[1],
});
await assert.rejects(
  write(2, "Created", { ...lead, id: crypto.randomUUID(), owner_id: ids[1] }),
);
const updated = { ...lead, secrets: {}, revision: 0, finance_id: ids[4] };
await write(3, "Assigned", updated);
await assert.rejects(write(0, "Edited", updated));
await assert.rejects(write(1, "Edited", { ...updated, revision: 1 }));
await db.exec("set role authenticated");
for (const [i, id] of ids.entries()) {
  await db.exec("set test.uid='" + id + "'");
  assert.equal(
    (await db.query("select id from leads")).rows.length,
    [1, 1, 1, 2, 1, 0, 2][i],
  );
  if (i < 3 || i === 4)
    assert.equal((await db.query("select id from events")).rows.length, 0);
  await assert.rejects(db.query("select secrets from leads"));
  await assert.rejects(db.query("select preview_request('Read',null,'{}')"));
  await assert.rejects(db.query("select collect_request('Copy',null,'{}')"));
  await assert.rejects(write(3, "Assigned", updated));
}
console.log("Scope, secrets, ownership and concurrency checks passed");
await db.exec("reset role");
await db.exec(readFileSync("v03.sql", "utf8"));
const leadData = {
  name: "Fictional Person",
  address: "101 Demo Road",
  email: "fictional@example.com",
  mobile: "+27821234567",
  identityKey: "test-hash",
};
const create = (i, owner, data) =>
  write(i, "Created", { id: crypto.randomUUID(), owner_id: ids[owner], data });
await create(0, 0, leadData);
const other = {
  name: "Other",
  address: "Another",
  mobile: "+27829999999",
  email: "other@example.com",
};
for (const conflict of [
  { alternative: "082 123 4567" },
  { email: "FICTIONAL@example.com" },
  { identityKey: "test-hash" },
])
  await assert.rejects(
    create(1, 1, { ...other, ...conflict }),
    /duplicate contact/,
  );
const similar = {
  ...other,
  name: "Fictional PERSON",
  address: "101 Demo Rd".replace("Rd", "Road."),
  reviewed: "yes",
};
await assert.rejects(create(1, 1, similar), /duplicate review/);
await create(2, 0, similar);
console.log("Cross-team warnings, identity hashes and manager review passed");
await db.close();
