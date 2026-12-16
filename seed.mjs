import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
const e = process.env;
if (
  e.LTI_DEMO !== "true" ||
  e.NODE_ENV === "production" ||
  e.VERCEL_ENV === "production" ||
  e.SUPABASE_URL !== e.DEMO_PROJECT_URL ||
  !process.stdout.isTTY
)
  throw Error("Use an isolated demo project and an interactive terminal");
const db = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
async function checked(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
const ids = {};
for (const [i, login] of [
  "admin",
  "superadmin",
  "manager1",
  "manager2",
  "rep1",
  "rep2",
  "rep3",
  "rep4",
  "rep5",
  "finance",
  "compliance",
].entries()) {
  const email = login + "@lti-demo.example",
    password = randomBytes(18).toString("base64url");
  const { user } = await checked(
    db.auth.admin.createUser({ email, password, email_confirm: true }),
  );
  ids[login] = user.id;
  console.log(email, password);
  await checked(
    db
      .from("staff")
      .insert({
        id: user.id,
        name: [
          "Ava James",
          "Alex Ford",
          "Ella Reed",
          "Sam Peters",
          "Maya Botha",
          "Neo Pillay",
          "Tom Smith",
          "Amina Jones",
          "Liam Adams",
          "Jo Scott",
          "Kim Brown",
        ][i],
        team: [2, 4, 5, 6].includes(i)
          ? "Atlantic"
          : [3, 7, 8].includes(i)
            ? "Indian Ocean"
            : "",
        role: login.replace(/\d/, ""),
        demo: true,
      }),
  );
}
const packages = await checked(db.from("packages").select());
for (let i = 0; i < 25; i++) {
  const id = crypto.randomUUID(),
    owner_id = ids["rep" + ((i % 5) + 1)],
    p = packages[i % 2],
    stage = Math.floor(i / 5),
    name =
      ["Ari", "Zoe", "Noah", "Amy", "Leo"][i % 5] +
      " " +
      ["West", "Brown", "Harris", "Hill", "King"][stage];
  const date = new Date(Date.now() - (i % 5) * 30 * 86400000).toISOString();
  const data = {
    name,
    email: "client" + i + "@example.com",
    mobile: "+27000000000",
    channel: "Email",
    source: "Referral",
    address: "Cape Town",
    interest: p.id,
    status: ["New", "Verified", "Consultation", "Awaiting signature", "Signed"][
      stage
    ],
    history: [],
    consultations: [],
  };
  if (stage) data.verified = date;
  if (stage === 2)
    data.consultations.push({
      when: new Date(Date.now() + (i + 1) * 3600000).toISOString(),
      outcome: "Scheduled",
    });
  if (stage > 2)
    Object.assign(data, {
      contract: {
        company: "Leisure Travel International",
        customer: name,
        reference: id,
        issued: date,
        package: p.data,
        methodOfPayment: "Card link",
        ...(stage === 4
          ? { signed: date, signature: name, consent: true }
          : {}),
      },
      balance: p.data.price,
      payment: "Outstanding",
      mandate: "None",
    });
  await checked(
    db
      .from("leads")
      .insert({
        id,
        owner_id,
        data,
        finance_id: stage === 4 ? ids.finance : null,
        compliance_id: stage > 1 ? ids.compliance : null,
      }),
  );
}
