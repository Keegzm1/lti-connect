import { department, types, status, phrases } from "./experience.ts";
import { randomBytes, randomInt } from "node:crypto";
const secret = () => randomBytes(32).toString("hex");
export function configure(b: any, old: any, ok: any) {
  if (b.preferences) {
    const timeout = Number(b.timeout),
      retention = Number(b.retention);
    ok(
      Number.isInteger(timeout) &&
        timeout >= 5 &&
        timeout <= 1440 &&
        Number.isInteger(retention) &&
        retention >= 1 &&
        retention <= 3650 &&
        ["All staff", "Administrators"].includes(b.mfa),
    );
    return { ...old, mfa: b.mfa, timeout, retention };
  }
  if (b.workflow) {
    const target = Number(b.target),
      days = Number(b.days);
    ok(
      Number.isSafeInteger(target) &&
        target >= 0 &&
        Number.isInteger(days) &&
        days >= 1 &&
        days <= 365,
    );
    return { ...old, target, days };
  }
  if (b.staffAction) {
    ok(
      ["invite", "reset"].includes(b.staffAction) &&
        typeof b.display === "string" &&
        b.display.trim(),
    );
    const text = (
      "Simulated " +
      b.staffAction +
      " · " +
      b.display +
      (b.staffAction === "invite" ? " · " + b.position + " · " + b.group : "")
    ).slice(0, 160);
    return {
      ...old,
      staffLog: [
        { text, at: new Date().toISOString() },
        ...(old.staffLog || []),
      ].slice(0, 30),
    };
  }
  const copy = { ...old.copy };
  if (b.restore) return { ...old, copy: {} };
  if (b.policy)
    return {
      ...old,
      disabled: types.filter((t) => b.disabled.includes(t)),
      restricted: ["finance", "compliance"].filter((t) =>
        b.restricted.includes(t),
      ),
    };
  ok(Object.hasOwn(phrases, b.stage));
  for (const suffix of ["", "Done"]) {
    const k = b.stage + suffix,
      v = b.copy[k];
    ok(typeof v === "string" && v.length <= 180);
    copy[k] = v.trim();
  }
  return { ...old, copy };
}
export function collect(ctx: any) {
  const { row, b, me, ok, digest, policy = {}, date, now, origin } = ctx;
  const d = row.data,
    list = (d.documents ??= []),
    vault = (row.secrets.collect ??= {}),
    user = me?.name || "Customer",
    admin = ["admin", "superadmin"].includes(me?.role);
  d.documents = list;
  row.secrets.collect = vault;
  let q = list.find((x: any) => x.key === b.key);
  const action = b.action,
    out: any = {};
  if (action === "create") {
    ok(me && ctx.sales && !d.closed, "Choose an open sales record");
    ok(
      Array.isArray(b.items) &&
        b.items.length &&
        b.items.length <= types.length,
    );
    ok(
      Date.parse(b.deadline) > now &&
        Date.parse(b.expires) >= Date.parse(b.deadline),
      "Expiry must follow a future deadline",
    );
    const key = crypto.randomUUID();
    q = {
      key,
      created: date,
      delivery: ["Email", "SMS", "Email + SMS"].includes(b.delivery)
        ? b.delivery
        : "Email",
      remind: !!b.remind,
      deadline: b.deadline,
      expires: b.expires,
      instructions: String(b.instructions || "").slice(0, 600),
      events: [],
      items: b.items.map((i: any) => {
        ok(types.includes(i.type) && !policy.disabled?.includes(i.type));
        const role = department(i.type);
        const reviewer = i.reviewer === "admin" ? "admin" : role;
        ok(
          reviewer === "admin" ||
            (row[role + "_id"] && !policy.restricted?.includes(role)),
          "Assign an available reviewer or select Administration",
        );
        const label =
          i.type === "Custom"
            ? String(i.label || "")
                .trim()
                .slice(0, 80)
            : i.type;
        ok(label);
        return {
          type: i.type,
          label,
          required: !!i.required,
          reviewer,
          count: 0,
        };
      }),
    };
    list.unshift(q);
    vault[key] = { files: {}, notes: [] };
  }
  ok(q, "Document request unavailable");
  const v = vault[q.key],
    i = Number.isInteger(b.index) ? q.items[b.index] : undefined,
    audit = (event: string) => q.events.unshift({ date, user, event });
  function rotate() {
    if (!v.seed || !v.initial) v.seed = secret();
    delete v.initial;
    const token = digest(v.seed);
    v.hash = digest(token);
    delete v.session;
    delete v.otp;
    out.link = origin + "/#collect/" + row.id + "/" + q.key + "." + token;
  }
  if (!me) {
    ok(
      q.sent && v.hash === digest(b.secret),
      "Invalid or superseded document link",
    );
    ok(!q.revoked, "This link was revoked");
    ok(Date.parse(q.expires) > now, "This link has expired");
    if (action === "open") {
      ok(
        !v.last || now - v.last >= 30000,
        "Please wait 30 seconds before requesting another code",
      );
      const code = String(randomInt(100000, 1000000));
      v.last = now;
      v.otp = { hash: digest(code), until: now + 300000, left: 5 };
      q.opened = date;
      audit("Opened");
      return { code };
    }
    if (action === "verify") {
      ok(
        v.otp?.left > 0 && v.otp.until > now,
        "Request a fresh verification code",
      );
      v.otp.left--;
      if (digest(String(b.code)) !== v.otp.hash) {
        audit("Verification failed");
        return { invalid: true };
      }
      delete v.otp;
      out.proof = secret();
      v.session = digest(out.proof);
      v.until = now + 1800000;
      audit("Verified");
    } else {
      ok(
        v.session === digest(String(b.proof)) && v.until > now,
        "Verify your link again",
      );
      if (action === "upload") {
        ok(
          i &&
            (!q.final ||
              ["Rejected", "Resubmission required"].includes(i.state)) &&
            (!i.state ||
              ["Rejected", "Resubmission required", "Uploaded"].includes(
                i.state,
              )),
        );
        ok(["PDF", "Image"].includes(b.sample) && i.count < 30);
        const files = (v.files[b.index] ??= []);
        files.push({ date, sample: b.sample, version: ++i.count });
        i.state = "Uploaded";
        i.sample = b.sample;
        q.final = null;
        audit("Sample received · " + i.label + " v" + i.count);
      } else {
        ok(
          action === "submit" &&
            !q.final &&
            q.items.some((x: any) => x.state === "Uploaded") &&
            q.items.every(
              (x: any) =>
                (!x.required || x.count) &&
                !["Rejected", "Resubmission required"].includes(x.state),
            ),
          "Complete the required checklist first",
        );
        for (const item of q.items)
          if (item.state === "Uploaded") item.state = "Submitted";
        q.final = date;
        for (const x of q.items)
          if (x.state === "Submitted") x.submitted = date;
        q.first ??= date;
        audit("Customer submission received");
      }
    }
    return {
      ...out,
      request: {
        items: q.items,
        deadline: q.deadline,
        instructions: q.instructions,
        final: q.final,
      },
    };
  }
  if (["create", "send", "revoke"].includes(action)) {
    ok(
      ctx.sales &&
        (!q.revoked || action === "send") &&
        status(q) !== "Approved",
    );
    if (action === "revoke") {
      q.revoked = date;
      audit("Revoked");
    } else {
      if (action === "send") {
        if (Date.parse(q.expires) <= now) {
          ok(Date.parse(b.expires) > now, "Choose a new expiry");
          q.expires = b.expires;
        }
        delete q.revoked;
        if (!q.sent) v.initial = true;
        q.sent = date;
        delete v.last;
        audit("Document request issued");
      } else audit("Requested");
      rotate();
    }
  } else {
    ok(
      i &&
        (admin ||
          (me.role === i.reviewer &&
            !policy.restricted?.includes(me.role) &&
            row[me.role + "_id"] === me.id)),
    );
    ok(i.count && i.state !== "Uploaded");
    const files = v.files[b.index];
    if (action === "inspect") {
      audit("Previewed · " + i.label);
      return { files, notes: v.notes.filter((n: any) => n.index === b.index) };
    }
    ok(
      !q.revoked &&
        ["Submitted", "Under review", "Rejected"].includes(i.state) &&
        [
          "Approved",
          "Rejected",
          "Resubmission required",
          "Under review",
        ].includes(action),
    );
    ok(i.state !== "Rejected" || action === "Resubmission required");
    i.state = action;
    i.reviewed = date;
    i.by = user;
    const review = {
      index: b.index,
      date,
      user,
      action,
      note: String(b.note || "").slice(0, 600),
      version: i.count,
    };
    v.notes.unshift(review);
    audit(
      (action === "Resubmission required" ? "Replacement requested" : action) +
        " · " +
        i.label +
        " v" +
        i.count,
    );
    if (action === "Resubmission required" || action === "Rejected") {
      delete q.revoked;
      q.sent = date;
      delete v.last;
      rotate();
    }
    if (q.items.every((x: any) => !x.required || x.state === "Approved"))
      audit("All mandatory documents approved");
  }
  return out;
}
