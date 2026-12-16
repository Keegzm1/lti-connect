import { collect, configure } from "../collect.ts";
import { editMeeting, normalizeMeeting } from "../meetings.ts";
import { brandPaths } from "../brand.ts";
import {
  mark,
  packChoices,
  mandatory,
  packText,
  remaining,
  communications,
} from "../journey.ts";
import { createClient } from "@supabase/supabase-js";
import {
  randomInt,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
const env = process.env;
const preview = env.VERCEL_ENV === "preview";
const origin =
  preview && env.VERCEL_URL ? "https://" + env.VERCEL_URL : env.APP_URL;
const demo =
  env.SUPABASE_URL === env.DEMO_PROJECT_URL &&
  env.LTI_DEMO === "true" &&
  env.VERCEL_ENV !== "production" &&
  (preview || env.NODE_ENV !== "production");
function configured() {
  return !!(
    env.SUPABASE_URL &&
    env.SUPABASE_ANON_KEY &&
    (preview
      ? env.LTI_PREVIEW_WORKER_PASSWORD
      : env.SUPABASE_SERVICE_ROLE_KEY) &&
    env.LTI_SECRET &&
    env.LTI_SECRET.length >= 32 &&
    (!preview || (demo && env.VERCEL_URL)) &&
    (env.VERCEL_ENV !== "production" || env.LTI_DEMO !== "true")
  );
}
export async function GET() {
  return Response.json(
    { service: "LTI Connect", configured: configured() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
class RequestError extends Error {}
const fail = (msg = "Access denied"): never => {
  throw new RequestError(msg);
};
const ok = (value: any, msg?: string) => {
  if (!value) fail(msg);
};
const json = (data: any) =>
  Response.json(data, { headers: { "Cache-Control": "no-store" } });
function digest(value: string) {
  return createHmac("sha256", env.LTI_SECRET!).update(value).digest("hex");
}
function match(a: string, b: string) {
  return (
    !!a &&
    a.length === b.length &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b))
  );
}
const clean = (v: unknown) =>
  typeof v === "string" ? v.trim().slice(0, 1200) : "";
const fields = (x: any, n: string) =>
  Object.fromEntries(n.split(" ").map((k) => [k, clean(x[k])]));
async function pdf(
  contract: any,
  pack?: { d: any; items: string[] },
  certificate = false,
) {
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage(),
    y = 780;
  for (const [label, value] of Object.entries({
    ...contract,
    ink: undefined,
    ...contract.package,
    package: undefined,
  })) {
    if (value === undefined) continue;
    const line =
      label.toUpperCase() +
      "    " +
      String(value).replace(/[^ -~\u00a0-\u00ff]/g, "?");
    for (const part of line.match(/.{1,65}/g) || []) {
      if (y < 50) {
        page = doc.addPage();
        y = 780;
      }
      page.drawText(part, {
        x: 40,
        y,
        size: 11,
        font,
        color: rgb(0.04, 0.16, 0.34),
      });
      y -= 19;
    }
    y -= 5;
  }
  if (contract.ink?.length) {
    if (y < 145) {
      page = doc.addPage();
      y = 770;
    }
    for (const stroke of contract.ink) {
      for (let i = 1; i < stroke.length; i++) {
        const pt = (p: number[]) => ({
          x: 40 + p[0] * 0.55,
          y: y - p[1] * 0.55,
        });
        page.drawLine({
          start: pt(stroke[i - 1]),
          end: pt(stroke[i]),
          thickness: 1.3,
        });
      }
    }
  }
  const watermark = mark(contract);
  if (pack) {
    const content = packText(pack.d);
    for (const title of pack.items) {
      if (title === "Signed membership agreement") continue;
      const sheet = doc.addPage();
      sheet.drawText("LEISURE TRAVEL INTERNATIONAL    /    DEMONSTRATION", {
        x: 42,
        y: 775,
        size: 12,
      });
      sheet.drawText(title, {
        x: 42,
        y: 705,
        size: 21,
        color: rgb(0.07, 0.21, 0.49),
      });
      sheet.drawText(
        contract.customer.replace(/[^ -~]/g, "?") + " / " + contract.reference,
        { x: 42, y: 663, size: 10 },
      );
      let active = sheet,
        lineY = 610;
      for (const line of (content[title] || "")
        .replace(/[^ -~\n]/g, "?")
        .split("\n")) {
        for (const chunk of line.match(/.{1,68}/g) || []) {
          if (lineY < 60) {
            active = doc.addPage();
            lineY = 780;
          }
          active.drawText(chunk, { x: 42, y: lineY, size: 11, font });
          lineY -= 20;
        }
      }
    }
    if (certificate) while (doc.getPageCount() > 1) doc.removePage(0);
  }
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle("LTI Connect - " + watermark);
  for (const sheet of doc.getPages()) {
    brandPaths.forEach((path, index) =>
      sheet.drawSvgPath(path, {
        x: 444,
        y: 840,
        scale: 0.42,
        color: index ? rgb(0.05, 0.38, 0.65) : rgb(0.08, 0.16, 0.36),
      }),
    );
    sheet.drawText(watermark, {
      x: 100,
      y: 285,
      size: watermark.length > 9 ? 47 : 58,
      font: bold,
      color: rgb(0.12, 0.34, 0.7),
      rotate: degrees(34),
      opacity: 0.17,
    });
    sheet.drawText("LTI CONNECT   /   " + watermark, {
      x: 40,
      y: 21,
      size: 10,
      font: bold,
      color: rgb(0.06, 0.2, 0.43),
    });
  }
  return new Response(new Uint8Array(await doc.save()), {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "no-store",
      "Content-Disposition":
        "attachment; filename=LTI-" +
        (certificate ? "certificate" : pack ? "pack" : "contract") +
        ".pdf",
    },
  });
}
function client(jwt?: string) {
  return createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    ...(jwt ? { global: { headers: { Authorization: "Bearer " + jwt } } } : {}),
  });
}
let workerSession: Promise<{ token: string; expires: number }> | undefined;
async function loginWorker() {
  const { data, error } = await client().auth.signInWithPassword({
    email: "worker@lti-server.example",
    password: env.LTI_PREVIEW_WORKER_PASSWORD!,
  });
  if (error || !data.session)
    throw new RequestError("Demo data service unavailable");
  return {
    token: data.session.access_token,
    expires: data.session.expires_at!,
  };
}
async function workerRequest(
  operation: string,
  actor: string | null,
  payload: any,
) {
  if (workerSession && (await workerSession).expires < Date.now() / 1000 + 60)
    workerSession = undefined;
  workerSession ??= loginWorker().catch((error) => {
    workerSession = undefined;
    throw error;
  });
  return client((await workerSession).token).rpc(
    [
      "Copy",
      "Experience",
      "Document request",
      "Document portal",
      "Document review",
    ].includes(operation)
      ? "collect_request"
      : "preview_request",
    {
      operation,
      actor,
      payload,
    },
  );
}
export async function POST(req: Request) {
  try {
    ok(req.headers.get("content-type")?.startsWith("application/json"));
    ok(configured(), "This workspace is awaiting secure database setup.");
    ok(demo, "V0.3 is restricted to the demonstration environment.");
    const b = await req.json(),
      { op, id } = b,
      now = Date.now(),
      date = new Date(now).toISOString();
    const service = preview
      ? client()
      : createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
          auth: { persistSession: false },
        });
    const token = req.headers.get("authorization")?.split(" ")[1];
    const db = createClient(
      env.SUPABASE_URL!,
      env.SUPABASE_ANON_KEY!,
      token
        ? { global: { headers: { Authorization: "Bearer " + token } } }
        : {},
    );
    let actor: string | null = null;
    async function save(action: string, item: any) {
      const { error } = preview
        ? await workerRequest(action, actor, item)
        : await service.rpc("write_record", {
            a: actor,
            op: action,
            item,
          });
      if (error?.message?.includes("duplicate contact"))
        fail(
          "Duplicate contact detected. Ask a manager to review the existing record before proceeding.",
        );
      if (error?.message?.includes("duplicate review"))
        fail(
          "Possible name and address match. A manager must review this before creating a separate record.",
        );
      if (error?.message?.includes("meeting conflict"))
        fail(
          "Scheduling conflict. The host is busy. Choose another time or host.",
        );
      if (error?.message?.includes("invalid meeting host"))
        fail("Choose an active host from the lead owner’s team.");
      ok(!error, "Change rejected. Refresh and check permissions.");
    }
    async function getLead() {
      const { data } = preview
        ? await workerRequest("Read", actor, { id })
        : await service.from("leads").select().eq("id", id).single();
      ok(data, "Record unavailable");
      return data!;
    }
    function log(d: any, type: string, extra = "") {
      d.communications ??= [];
      d.communications.push({ type, date, extra });
    }
    function closeSale(d: any) {
      if (!d.closed && d.contract?.signed && !remaining(d).length) {
        d.closed = date;
        d.status = "Closed";
        log(d, "Sales closure notification");
      }
    }
    function issueLink(s: any, kind: string, details: any = {}) {
      const ticket = randomBytes(32).toString("hex");
      s["v2_" + kind] = {
        hash: digest(ticket),
        sent: now,
        until: now + 86400000,
        reference: crypto.randomUUID(),
        ...details,
      };
      return ticket;
    }
    if (op === "copy") {
      const { data } = preview
        ? await workerRequest("Copy", null, {})
        : { data: {} };
      return json(data || {});
    }
    async function documents(row: any, me: any, policy: any, sales: boolean) {
      const result = collect({
        row,
        b,
        me,
        policy,
        sales,
        ok,
        digest,
        now,
        date,
        origin,
      });
      closeSale(row.data);
      const operation = !me
        ? "Document portal"
        : ["create", "send", "revoke"].includes(b.action)
          ? "Document request"
          : "Document review";
      const { error } = await workerRequest(operation, actor, row);
      ok(!error, "Record changed. Refresh and retry.");
      return json(result);
    }
    if (op === "collectPortal") {
      ok(preview && typeof b.secret === "string" && b.secret.length === 64);
      return documents(await getLead(), null, {}, false);
    }
    if (b.ticket) {
      const kind = b.kind;
      ok(
        ["sign", "pay", "mandate", "meeting", "pack", "receipt"].includes(
          kind,
        ) && typeof b.ticket === "string",
      );
      const row = await getLead(),
        d = row.data,
        s = row.secrets,
        key =
          kind === "meeting" && s["meeting_" + digest(b.ticket)]
            ? "meeting_" + digest(b.ticket)
            : "v2_" + kind,
        t = s[key];
      ok(
        t?.until > now && match(t.hash, digest(b.ticket)),
        "Link expired or already used",
      );
      if (kind === "meeting") {
        const meeting = d.consultations.find(
          (m: any) =>
            (!t.meetingId || m.id === t.meetingId) &&
            m.when === t.when &&
            m.outcome === "Scheduled",
        );
        ok(meeting, "This meeting is no longer scheduled.");
        if (op === "join") {
          meeting.joined = date;
          meeting.confirmation = "Confirmed";
          await save("Meeting joined", row);
        }
        return json({
          when: meeting.when,
          duration: meeting.duration || 30,
          platform: meeting.platform || "LTI Room",
          joined: op === "join",
          customer: d.name,
        });
      }
      if (kind === "sign") {
        ok(d.contract && !d.contract.signed && !d.correction);
        if (op === "accessCode") {
          ok(
            (t.count || 0) < 5 && (!t.last || now - t.last >= 30000),
            "Wait 30 seconds between codes. Maximum five per link.",
          );
          const code = randomInt(1000000).toString().padStart(6, "0");
          t.challenge = {
            until: now + 300000,
            tries: 0,
            hash: digest(b.ticket + code),
          };
          t.last = now;
          t.count = (t.count || 0) + 1;
          delete t.proof;
          log(d, "Contract access OTP");
          await save("Access code", row);
          return json({ locked: true, code });
        }
        if (op === "unlock") {
          const challenge = t.challenge;
          ok(
            challenge?.until > now && challenge.tries < 5,
            "Code expired or locked. Request a new code.",
          );
          if (!match(challenge.hash, digest(b.ticket + clean(b.code)))) {
            challenge.tries++;
            await save("Access failed", row);
            fail("Incorrect signing code");
          }
          const proof = randomBytes(32).toString("hex");
          t.proof = digest(proof);
          t.verified = date;
          t.accessUntil = now + 1800000;
          delete t.challenge;
          await save("Access verified", row);
          return json({ proof });
        }
        if (
          !t.proof ||
          t.accessUntil <= now ||
          !match(t.proof, digest(String(b.proof)))
        ) {
          if (op === "view") return json({ locked: true });
          fail("Verify your private signing code first.");
        }
        if (op === "correction") {
          ok(clean(b.reason), "Explain what needs correcting.");
          d.correction = { reason: clean(b.reason), date };
          d.status = "Correction requested";
          delete s.v2_pay;
          delete s.v2_mandate;
          delete s[key];
          await save("Correction requested", row);
          return json({ corrected: true });
        }
      }
      function summary() {
        const items = kind === "pack" ? t.items : d.pack || mandatory;
        const c = d.contract;
        const full = ["sign", "pack", "receipt"].includes(kind);
        return {
          contract: full
            ? c
            : {
                customer: c.customer,
                reference: c.reference,
                package: c.package,
                methodOfPayment: c.methodOfPayment,
              },
          amount: t.amount,
          reference: t.reference,
          balance: d.balance,
          payment: d.payment,
          mandate: d.mandate,
          closed: d.closed,
          pending: remaining(d),
          ...(full && c.signed
            ? {
                items,
                contents: Object.fromEntries(
                  items.map((title: string) => [title, packText(d)[title]]),
                ),
              }
            : {}),
        };
      }
      if (op === "view") return json(summary());
      if (["pdf", "certificate", "packPdf"].includes(op)) {
        ok(["sign", "receipt", "pack"].includes(kind));
        if (op === "pdf") return pdf(d.contract);
        ok(d.contract.signed);
        return pdf(
          d.contract,
          {
            d,
            items:
              op === "certificate"
                ? ["Electronic signature certificate"]
                : summary().items,
          },
          op === "certificate",
        );
      }
      ok(!["receipt", "pack"].includes(kind));
      if (kind === "mandate" && op === "bank") {
        d.mandate = "Awaiting bank authentication";
        await save("Bank authentication", row);
        return json(summary());
      }
      if (
        ["pay", "mandate"].includes(kind) &&
        ["cancel", "reject", "expire"].includes(op)
      ) {
        const status =
          kind === "pay"
            ? op === "cancel"
              ? "Cancelled"
              : "Failed"
            : op === "expire"
              ? "Expired"
              : "Rejected";
        if (kind === "pay") d.payment = status;
        else d.mandate = status;
        delete s[key];
        await save(
          (kind === "pay" ? "Payment " : "Mandate ") + status.toLowerCase(),
          row,
        );
        return json({ ...summary(), result: status });
      }
      ok(op === "accept" && b.agree === true);
      let action = "Signed",
        receipt = "";
      if (kind === "sign") {
        const signature = clean(b.signature);
        ok(
          signature.toLowerCase() === d.contract.customer.toLowerCase(),
          "Enter your full name as shown",
        );
        ok(
          clean(b.initials) && clean(b.initials).length <= 12 && b.ack === true,
          "Initials and acknowledgement required.",
        );
        const ink = b.ink || [];
        ok(
          Array.isArray(ink) &&
            JSON.stringify(ink).length < 60000 &&
            ink.every(
              (line: any) =>
                Array.isArray(line) &&
                line.every(
                  (p: any) =>
                    Array.isArray(p) &&
                    p.length === 2 &&
                    p.every(
                      (v: number, i: number) =>
                        Number.isFinite(v) && v >= 0 && v <= (i ? 160 : 600),
                    ),
                ),
            ),
          "Clear and redraw your signature.",
        );
        d.archives ??= [];
        d.archives.push({ ...d.contract });
        Object.assign(d.contract, {
          signature,
          initials: clean(b.initials),
          ink,
          signed: date,
          state: "Signed",
          consent: true,
          accessVerified: t.verified,
          method: "Demonstration only - no legal effect",
        });
        d.contract.seal = digest(JSON.stringify(d.contract));
        d.status = "Signed";
        log(d, "Signature confirmation");
        receipt = issueLink(s, "receipt", { until: now + 1800000 });
      } else if (kind === "pay") {
        ok(t.amount <= d.balance);
        d.balance -= t.amount;
        d.history.push({ amount: t.amount, date, reference: t.reference });
        d.payment = d.balance ? "Part paid" : "Paid";
        action = "Payment received";
      } else {
        ok(
          d.mandate === "Awaiting bank authentication",
          "Start bank authentication first",
        );
        d.mandate = "Approved";
        action = "Mandate approved";
      }
      delete s[key];
      closeSale(d);
      await save(action, row);
      return json({ ...summary(), done: true, receipt });
    }
    if (op === "logout") {
      if (token) await service.auth.admin.signOut(token, "local");
      return json({});
    }
    if (op === "login") {
      if (preview)
        ok(
          clean(b.email).toLowerCase().endsWith("@lti-demo.example"),
          "Invalid credentials",
        );
      ok(
        demo || !clean(b.email).toLowerCase().endsWith("@lti-demo.example"),
        "Account unavailable",
      );
      const { data, error } = await db.auth.signInWithPassword({
        email: clean(b.email),
        password: b.password,
      });
      ok(!error && data.session, "Invalid credentials");
      if (preview) {
        const profile = await client(data.session!.access_token)
          .from("staff")
          .select("demo,enabled")
          .eq("id", data.user!.id)
          .single();
        ok(profile.data?.demo && profile.data.enabled, "Account unavailable");
      }
      return json({ token: data.session!.access_token });
    }
    ok(token, "Sign in again");
    const {
      data: { user },
    } = await db.auth.getUser(token);
    ok(user, "Sign in again");
    actor = user!.id;
    const { data: me } = await db
      .from("staff")
      .select()
      .eq("id", actor)
      .single();
    ok(
      me?.enabled && (!me.demo || demo) && (!preview || me.demo),
      "Account unavailable",
    );
    if (op === "Password") {
      ok(
        typeof b.password === "string" && b.password.length >= 12,
        "Use at least 12 characters",
      );
      if (preview) {
        const response = await fetch(env.SUPABASE_URL + "/auth/v1/user", {
          method: "PUT",
          headers: {
            apikey: env.SUPABASE_ANON_KEY!,
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ password: b.password }),
        });
        ok(response.ok, "Password update failed");
        return json({});
      }
      const result = await service.auth.admin.updateUserById(actor!, {
        password: b.password,
      });
      ok(!result.error, "Password update failed");
      return json({});
    }
    const role = me!.role,
      admin = ["superadmin", "admin"].includes(role),
      sales = admin || ["rep", "manager"].includes(role);
    const { data: settings } = await db.from("settings").select().single();
    if (op === "identifier") {
      ok(admin || role === "compliance");
      const value = clean(b.value).toLowerCase();
      ok(/^(id|pp)-[a-z0-9-]+$/.test(value));
      const key = value.startsWith("id-") ? "identityKey" : "passportKey";
      const { data, error } = await db
        .from("leads")
        .select("id")
        .eq("data->>" + key, digest(value));
      ok(!error);
      return json({ ids: data?.map((l) => l.id) });
    }
    if (op === "load") {
      const results = await Promise.all([
        db.rpc("calendar_scope"),
        db.from("staff").select(),
        db.from("packages").select(),
        db
          .from("leads")
          .select(
            "id,owner_id,finance_id,compliance_id,data,created_at,updated_at,revision",
          )
          .order("updated_at", { ascending: false }),
        admin || role === "compliance"
          ? db.from("events").select().order("id", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);
      ok(
        results.every((r) => !r.error),
        "Could not load records",
      );
      const [calendar, staff, packages, leads, events] = results.map(
        (r) => r.data,
      );
      for (const l of leads) {
        for (const k of ["identity", "passport", "identityKey", "passportKey"])
          delete l.data[k];
      }
      return json({
        calendar,
        me,
        staff,
        packages,
        leads,
        events,
        settings: admin
          ? settings
          : {
              ...settings,
              experience: { ...settings?.experience, staffLog: undefined },
            },
        demo,
      });
    }
    if (op === "experience") {
      ok(preview && admin && settings);
      if (b.staffAction === "reset") {
        const person = await db
          .from("staff")
          .select("name,role")
          .eq("id", b.staffId)
          .single();
        ok(
          person.data &&
            (role === "superadmin" ||
              !["admin", "superadmin"].includes(person.data.role)),
        );
        b.display = person.data.name;
      }
      const previous = settings.experience,
        next = configure(b, previous, ok);
      const { error } = await workerRequest("Experience", actor, {
        previous,
        next,
      });
      ok(!error, "Refresh settings and retry");
      return json({});
    }
    if (op === "Configure") {
      ok(role === "superadmin" && clean(b.company));
      await save(op, { id: 1, company: clean(b.company) });
      return json({});
    }
    if (op === "Staff") {
      ok(admin && clean(b.name) && b.id !== actor);
      ok(
        role === "superadmin" ||
          ["rep", "manager", "finance", "compliance"].includes(b.role),
      );
      const key = id;
      ok(key, "Invitations are disabled in the demonstration");
      await save(op, {
        id: key,
        ...fields(b, "name team role"),
        enabled: !!b.enabled,
      });
      return json({});
    }
    if (op === "Package") {
      const p: any = fields(b, "name description benefits conditions terms");
      ok(admin && p.name);
      for (const key of ["price", "deposit", "monthly", "months"]) {
        p[key] = Number(b[key]);
        ok(
          Number.isSafeInteger(p[key]) && p[key] >= 0,
          "Use whole positive amounts",
        );
      }
      ok(
        p.months && p.price && p.price >= p.deposit,
        "Check duration and price",
      );
      p.active = !!b.active;
      await save(op, { id: id || crypto.randomUUID(), data: p });
      return json({});
    }
    const profile = fields(
      b,
      "name email mobile address source interest notes channel alternative suburb postalCode identity passport lastContact",
    );
    if (["Created", "Edited"].includes(op)) {
      profile.mobile = profile.mobile
        .replace(/[ ()-]/g, "")
        .replace(/^0(\d{9})$/, "+27$1")
        .replace(/^27(\d{9})$/, "+27$1");
    }
    if (op === "Created" || op === "Edited")
      ok(
        sales &&
          profile.name &&
          /^\S+@[^@\s]+\.\S+$/.test(profile.email) &&
          /^\+\d{8,15}$/.test(profile.mobile) &&
          ["Email", "SMS"].includes(profile.channel),
        "Check email and international mobile number",
      );
    if (["Created", "Edited"].includes(op)) {
      ok(
        (!profile.identity || /^ID-[a-z0-9-]+$/i.test(profile.identity)) &&
          (!profile.passport || /^PP-[a-z0-9-]+$/i.test(profile.passport)),
        "Use fictional identifiers starting ID- or PP-",
      );
      for (const key of ["identity", "passport"]) {
        if (profile[key])
          profile[key + "Key"] = digest(profile[key].toLowerCase());
        delete profile[key];
      }
      if (op === "Edited") {
        const existing = await db.from("leads").select("id,data");
        ok(
          !existing.error &&
            !existing.data?.some(
              (l: any) =>
                l.id !== id &&
                (l.data.email?.toLowerCase() === profile.email.toLowerCase() ||
                  l.data.mobile === profile.mobile),
            ),
          "This email or mobile already belongs to a lead, or the duplicate check failed.",
        );
      }
    }
    if (op === "Created") {
      if (
        (admin || role === "manager") &&
        b.reviewed === "on" &&
        clean(b.reason)
      )
        ((profile.reviewed = "yes"), (profile.reviewReason = clean(b.reason)));
      await save(op, {
        id: crypto.randomUUID(),
        owner_id: role === "rep" ? actor : b.owner_id,
        data: { ...profile, status: "New", history: [], consultations: [] },
      });
      return json({});
    }
    const visible = await db
      .from("leads")
      .select("id,revision")
      .eq("id", id)
      .single();
    ok(visible.data);
    const row = await getLead(),
      d = row.data,
      s = row.secrets;
    ok(
      row.revision === b.revision && visible.data!.revision === row.revision,
      "Refresh this record",
    );
    if (op === "collect") {
      ok(preview && settings);
      return documents(row, me, settings.experience, sales);
    }
    if (["pdf", "packPdf", "certificate"].includes(op)) {
      const c = b.archive !== undefined ? d.archives?.[b.archive] : d.contract;
      ok(c);
      if (op === "pdf") return pdf(c);
      ok(c.signed && (op === "certificate" || d.pack));
      return pdf(
        c,
        {
          d,
          items:
            op === "certificate"
              ? ["Electronic signature certificate"]
              : d.pack,
        },
        op === "certificate",
      );
    }
    let message = "",
      action = op;
    if (op === "Assigned") {
      if (admin)
        for (const field of ["finance", "compliance"]) {
          const target = b[field + "_id"];
          if (target)
            ok(
              (
                await db
                  .from("staff")
                  .select("id")
                  .eq("id", target)
                  .eq("role", field)
                  .eq("enabled", true)
                  .single()
              ).data,
            );
        }
      ok(admin || role === "manager");
      if (row.owner_id !== b.owner_id) {
        d.consultations = d.consultations.map((item: any) =>
          item.outcome === "Scheduled"
            ? {
                ...item,
                host: b.owner_id,
                changes: [
                  ...(item.changes || []),
                  {
                    action: "Lead reassigned",
                    previousHost: item.host || row.owner_id,
                    at: date,
                  },
                ],
              }
            : item,
        );
        for (const k of Object.keys(s))
          if (k.startsWith("meeting_") || k === "v2_meeting") delete s[k];
      }
      row.owner_id = b.owner_id;
      if (admin) {
        row.finance_id = b.finance_id || null;
        row.compliance_id = b.compliance_id || null;
      }
    } else if (op === "Edited") {
      ok(sales && !d.contract, "Issued records are locked");
      if (["email", "mobile", "channel"].some((k) => profile[k] !== d[k])) {
        delete d.verified;
        delete s.otp;
        d.status = "New";
      }
      Object.assign(d, profile);
    } else if (op === "Send code") {
      log(d, "Customer registration OTP");
      ok(sales && !d.contract);
      s.sent = (s.sent || []).filter((x: number) => x > now - 3600000);
      ok(
        s.sent.length < 5 && (!s.sent.length || now - s.sent.at(-1) >= 60000),
        "Wait one minute between codes. Maximum five per hour.",
      );
      s.sent.push(now);
      const code = randomInt(1000000).toString().padStart(6, "0");
      s.otp = { hash: digest(id + code), until: now + 300000, tries: 0 };
      message = "LTI contact code " + code + " expires in five minutes.";
    } else if (op === "Verify") {
      ok(sales && s.otp?.until > now && s.otp.tries < 5, "Request a new code");
      s.otp.tries++;
      if (!match(s.otp.hash, digest(id + clean(b.code)))) {
        await save("Failed verification", row);
        fail("Incorrect code");
      }
      delete s.otp;
      d.verified = date;
      d.status = "Verified";
      action = "Verified via " + d.channel;
    } else if (op === "Consultation") {
      ok(sales);
      const list = d.consultations.map((m: any, i: number) =>
        normalizeMeeting(m, row.owner_id, id + "-" + i),
      );
      const previous = b.meetingId
        ? list.find((m: any) => m.id === b.meetingId)
        : !b.create && b.outcome !== "Scheduled"
          ? list.find(
              (m: any) => m.when === b.when && m.outcome === "Scheduled",
            )
          : undefined;
      ok(!b.meetingId || previous, "Meeting unavailable.");
      let event;
      try {
        event = editMeeting(
          b,
          row.owner_id,
          previous,
          admin || role === "manager",
        );
      } catch (e: any) {
        fail(e.message);
      }
      if (event!.host !== row.owner_id && event!.host !== previous?.host) {
        const team = await db
          .from("staff")
          .select("id,team,role,enabled")
          .in("id", [row.owner_id, event!.host]);
        ok(
          team.data?.length === 2 &&
            team.data[0].team === team.data[1].team &&
            team.data.every((x) => x.role === "rep" && x.enabled),
          "Choose an active representative on the same team.",
        );
      }
      if (previous) {
        if (
          previous.when !== event!.when ||
          previous.host !== event!.host ||
          event!.outcome !== "Scheduled"
        ) {
          for (const k of Object.keys(s))
            if (
              (k.startsWith("meeting_") || k === "v2_meeting") &&
              (s[k].meetingId === previous.id ||
                (s[k].when === previous.when && !s[k].meetingId))
            )
              delete s[k];
        }
        d.consultations = list.map((m: any) =>
          m.id === previous.id ? event : m,
        );
      } else d.consultations = [...list, event];
      if (!d.contract) d.status = "Consultation";
    } else if (op === "Communication") {
      ok(
        sales &&
          Object.hasOwn(communications, b.type) &&
          b.type !== "Contract access OTP",
      );
      log(d, b.type, "Simulated message only");
    } else if (op === "Meeting invitation" || op === "Meeting reminder") {
      const meeting = d.consultations.find(
        (x: any) =>
          (b.meetingId && x.id ? x.id === b.meetingId : x.when === b.when) &&
          x.outcome === "Scheduled",
      );
      ok(sales && meeting, "Schedule an active appointment first.");
      const ticket = randomBytes(32).toString("hex");
      const hash = digest(ticket);
      for (const k of Object.keys(s))
        if (k.startsWith("meeting_") && s[k].until <= now) delete s[k];
      s["meeting_" + hash] = {
        hash,
        when: meeting.when,
        meetingId: meeting.id,
        until: Math.max(
          now + 86400000,
          Date.parse(meeting.when) + (meeting.duration || 30) * 60000,
        ),
      };
      message = origin + "/#meeting/" + id + "/" + ticket;
      log(d, op, meeting.when);
    } else if (["Cancel", "Replace"].includes(op)) {
      ok(sales && d.contract && !d.contract.signed);
      if (
        op === "Replace" &&
        d.correction &&
        (d.history.length || d.mandate === "Approved")
      ) {
        const address = clean(b.address);
        ok(address, "Supply the corrected residential address.");
        d.archives ??= [];
        d.archives.push({ ...d.contract, state: "Replaced" });
        d.address = address;
        d.contract = {
          ...d.contract,
          address,
          issued: date,
          version: d.archives.length + 1,
          state: "Prepared",
        };
        d.status = "Prepared";
        delete d.correction;
        delete s.v2_sign;
        await save(op, row);
        return json({
          message: "Corrected copy prepared. Payment terms preserved.",
        });
      }
      ok(
        !d.history.length && d.mandate !== "Approved",
        "Only unpaid agreements may be withdrawn.",
      );
      d.archives ??= [];
      d.archives.push({
        ...d.contract,
        state: op === "Cancel" ? "Cancelled" : "Replaced",
      });
      for (const k of [
        "contract",
        "balance",
        "payment",
        "mandate",
        "correction",
      ])
        delete d[k];
      for (const k of [
        "sign",
        "pay",
        "mandate",
        "v2_sign",
        "v2_pay",
        "v2_mandate",
      ])
        delete s[k];
      d.status = "Verified";
    } else if (op === "Generate pack" || op === "Send pack") {
      ok(sales && d.contract?.signed);
      if (op === "Generate pack") {
        d.pack = packChoices(d).filter(
          (x) =>
            mandatory.includes(x) ||
            (Array.isArray(b.items) && b.items.includes(x)),
        );
        d.generated = date;
        await pdf(d.contract, { d, items: d.pack });
      } else {
        ok(d.pack, "Generate your pack first");
        const ticket = issueLink(s, "pack", { items: d.pack });
        d.packSent = date;
        message = origin + "/#pack/" + id + "/" + ticket;
        log(d, "Welcome pack delivery", d.pack.join(", "));
        closeSale(d);
      }
    } else if (
      [
        "Draft",
        "Prepare",
        "Issue",
        "Resend",
        "Payment request",
        "Mandate request",
      ].includes(op)
    ) {
      const kind =
        op === "Payment request"
          ? "pay"
          : op === "Mandate request"
            ? "mandate"
            : "sign";
      if (kind === "sign") {
        if (d.contract && op === "Draft")
          fail("Replace the unsigned agreement before creating a draft.");
        ok(sales && d.verified && !d.contract?.signed && !d.correction);
        if (!d.contract) {
          ok(
            ["Draft", "Issue", "Prepare"].includes(op) &&
              ["Card link", "DebiCheck", "Transfer"].includes(b.method),
          );
          delete s.otp;
          const { data: p } = await db
            .from("packages")
            .select()
            .eq("id", d.interest)
            .single();
          ok(p?.data.active, "Select an active package");
          d.contract = {
            company: settings!.company,
            reference: id,
            version: (d.archives?.length || 0) + 1,
            customer: d.name,
            address: d.address,
            email: d.email,
            mobile: d.mobile,
            issued: date,
            methodOfPayment: b.method,
            package: p!.data,
          };
          d.balance = p!.data.price;
          d.payment = "Outstanding";
          d.mandate = "None";
        }
        d.status =
          op === "Draft"
            ? "Draft"
            : op === "Prepare"
              ? "Prepared"
              : "Awaiting signature";
        d.contract.state = d.status;
        if (op === "Draft" || op === "Prepare") {
          delete s.v2_sign;
          await save(op, row);
          return json({ message: d.status });
        }
      } else {
        ok(
          (sales || role === "finance") &&
            d.contract &&
            d.contract.state !== "Draft" &&
            !d.closed &&
            !d.correction,
        );
        if (kind === "mandate") {
          ok(d.mandate !== "Approved");
          d.mandate = "Requested";
        }
      }
      const amount = kind === "pay" ? Number(b.amount) : 0;
      if (kind === "pay")
        ok(
          Number.isSafeInteger(amount) && amount > 0 && amount <= d.balance,
          "Invalid amount",
        );
      const ticket = issueLink(s, kind, { amount });
      delete s[kind];
      log(
        d,
        kind === "pay"
          ? "Payment request"
          : kind === "mandate"
            ? "DebiCheck mandate request"
            : "Secure contract delivery",
        amount ? "R " + amount : "",
      );
      message = origin + "/#" + kind + "/" + id + "/" + ticket;
    } else fail();
    await save(action, row);
    if (message && !demo) fail("Simulations require demonstration mode");
    return json({
      message: message ? (demo ? message : "Sent to customer") : "Saved",
    });
  } catch (e) {
    return json({
      error: e instanceof RequestError ? e.message : "Request rejected",
    });
  }
}
