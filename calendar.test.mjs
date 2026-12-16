import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { editMeeting, overlaps } from "./app/meetings.ts";
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;`);
const load = (name) => db.exec(readFileSync(name + ".sql", "utf8"));
await load("schema");
const staff = Array.from({ length: 10 }, () => crypto.randomUUID()),
  leads = staff.slice(0, 5).map(() => crypto.randomUUID());
for (const [i, id] of staff.entries()) {
  await db.query("insert into auth.users values ($1)", [id]);
  await db.query(
    "insert into staff(id,name,role,team,demo) values ($1,$2,$3,$4,true)",
    [
      id,
      "Demo " + i,
      i < 5
        ? "rep"
        : ["manager", "manager", "admin", "finance", "compliance"][i - 5],
      i < 3 || i === 5 ? "A" : "B",
    ],
  );
  if (i < 5)
    await db.query("insert into leads(id,owner_id,data) values($1,$2,$3)", [
      leads[i],
      id,
      JSON.stringify({ name: "Client " + i, consultations: [] }),
    ]);
}
await load("calendar-demo");
await load("calendar");
await load("calendar-demo");
const get = async () =>
  (await db.query("select id,data,owner_id from leads")).rows;
const all = (await get()).flatMap((r) => r.data.consultations);
assert.equal(all.length, 35);
assert.equal(all.filter((m) => all.some((n) => overlaps(m, n))).length, 2);
const when = new Date(Date.now() + 86400000 * 45).toISOString();
const event = editMeeting({ when, duration: 45 }, staff[0]);
const insert = (i, m) =>
  db.query(
    "update leads set data=jsonb_set(data,'{consultations}',(data->'consultations')||jsonb_build_array($1::jsonb)) where id=$2",
    [JSON.stringify(m), leads[i]],
  );
await insert(0, event);
await assert.rejects(
  insert(1, { ...event, id: crypto.randomUUID() }),
  /meeting conflict/,
);
await assert.rejects(
  insert(3, { ...event, id: crypto.randomUUID() }),
  /invalid meeting host/,
);
await insert(1, {
  ...event,
  id: crypto.randomUUID(),
  when: new Date(Date.parse(when) + 2700000).toISOString(),
});
assert.throws(
  () => editMeeting({ host: staff[1] }, staff[0], event),
  /manager/,
);
assert.throws(() => editMeeting({ attach: true }, staff[0], event), /Consent/);
const moved = editMeeting(
  { host: staff[1], when: new Date(Date.now() + 86400000 * 49).toISOString() },
  staff[0],
  event,
  true,
);
assert.equal(moved.changes.length, 2);
assert.equal(
  editMeeting({ outcome: "Cancelled" }, staff[1], moved).outcome,
  "Cancelled",
);
await db.exec("set role authenticated");
for (const [i, id] of staff.entries()) {
  await db.exec("set test.uid='" + id + "'");
  const data = (await db.query("select calendar_scope() as c")).rows[0].c;
  assert.equal(data.directory.length, [4, 4, 4, 3, 3, 4, 3, 7, 0, 0][i]);
  assert.ok(
    data.hosted.every(
      (x) =>
        x.meeting.host === id &&
        x.owner_id !== id &&
        !("notes" in x.meeting) &&
        !("email" in x),
    ),
  );
  assert.equal((await get()).length, [1, 1, 1, 1, 1, 3, 2, 5, 0, 0][i]);
}
console.log(
  "Calendar seed, overlap protection, host transfer, record scope and all team projections passed",
);
await db.close();
