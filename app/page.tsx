"use client";
import { useState, useEffect } from "react";
import {
  Plane,
  Menu,
  LayoutDashboard,
  Users,
  FileText,
  CalendarDays,
  Wallet,
  Package,
  ShieldCheck,
  History,
  Settings,
  Bell,
  LogOut,
  Search,
  Plus,
  ChevronRight,
  Clock,
  TrendingUp,
  Stamp,
  UserPlus,
  RefreshCw,
} from "lucide-react";
import { Button as B } from "../components/ui/button";
const money = (n: number) => "R " + Number(n).toLocaleString("en-ZA");
const dt = (v: string) =>
  v
    ? new Date(v).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const short = (v: string) => v.slice(0, 8).toUpperCase();
const logo = (
  <div className="flex items-center gap-3">
    <span className="bg-blue-600 rounded-xl p-2">
      <Plane size={25} />
    </span>
    <strong className="text-xl text-white">
      LTI <span className="font-normal">Connect</span>
    </strong>
  </div>
);
function Field({
  label,
  name,
  value,
  type = "text",
  options,
  optional = false,
}: any) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value ?? ""} required={!optional}>
          <option value="">{optional ? "None" : "Choose…"}</option>
          {options.map((o: any) => (
            <option key={o.id || o} value={o.id || o}>
              {o.name || o}
            </option>
          ))}
        </select>
      ) : type === "checkbox" ? (
        <input name={name} type="checkbox" defaultChecked={!!value} />
      ) : (
        <input
          type={type}
          required={!optional}
          name={name}
          defaultValue={value ?? ""}
        />
      )}
    </label>
  );
}
function Terms({ c }: any) {
  return (
    <article>
      <h2>{c.company}</h2>
      <p>
        {c.customer} · {c.email} · {c.mobile}
      </p>
      <p>{c.address}</p>
      <p>
        Agreement {short(c.reference)} · {dt(c.issued)}
      </p>
      <h3>
        {c.package.name} · {c.package.months} months
      </h3>
      <p>{c.package.description}</p>
      <p>{c.package.benefits}</p>
      <p>{c.package.conditions}</p>
      <b>
        {money(c.package.price)} · {c.methodOfPayment}
      </b>
      <p>
        Deposit {money(c.package.deposit)} · Monthly {money(c.package.monthly)}
      </p>
      <p>{c.package.terms}</p>
      {c.signed && (
        <p>
          Signed by {c.signature} on {dt(c.signed)}
        </p>
      )}
    </article>
  );
}
export default function Home() {
  const [app, set] = useState<any>(),
    [token, auth] = useState(""),
    [link, portal] = useState<any>(),
    [view, show] = useState("Overview"),
    [key, select] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [q, search] = useState(""),
    [filter, choose] = useState("All"),
    [sort, order] = useState("Updated"),
    [collapsed, toggle] = useState(false),
    [mobile, drawer] = useState(false),
    [edit, change] = useState<any>(),
    [ready, start] = useState(false);
  async function request(body: any, t = token) {
    const res = await fetch("/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + t,
      },
      body: JSON.stringify(body),
    });
    if (res.headers.get("content-type")?.includes("pdf")) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = "LTI-contract.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return {};
    }
    const result = await res.json();
    if (result.error) throw Error(result.error);
    return result;
  }
  async function run(body: any, t = token) {
    wait(true);
    say("");
    try {
      if (body.op === "login") {
        t = (await request(body)).token;
        auth(t);
        sessionStorage.setItem("session", t);
      } else if (body.op !== "load") {
        const r = await request(body, t);
        if (body.op === "pdf") return;
        if (body.ticket) {
          portal({ ...body, ...r, signature: undefined });
          return;
        }
        say(r.message || "Saved");
        change(null);
        if (body.op === "Created") show("Leads");
      }
      set(await request({ op: "load" }, t));
    } catch (e: any) {
      say(e.message);
      if (
        e.message === "Sign in again" ||
        e.message === "Account unavailable"
      ) {
        set(null);
        sessionStorage.clear();
      }
    } finally {
      wait(false);
      start(true);
    }
  }
  useEffect(() => {
    const fragment = location.hash.slice(1),
      [kind, id, ticket] = fragment.split("/");
    if (ticket && ["sign", "pay", "mandate"].includes(kind)) {
      portal({ kind, id, ticket });
      run({ op: "view", kind, id, ticket });
      return;
    }
    const invite = new URLSearchParams(fragment).get("access_token");
    if (invite) {
      window.history.replaceState(null, "", "/");
      sessionStorage.setItem("session", invite);
      show("Password");
    }
    const t = sessionStorage.getItem("session");
    if (t) {
      auth(t);
      run({ op: "load" }, t);
    } else start(true);
  }, []);
  function form(
    op: string,
    children: React.ReactNode,
    extra: any = {},
    label = op,
  ) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const values: any = Object.fromEntries(new FormData(e.currentTarget));
          if (values.when) values.when = new Date(values.when).toISOString();
          run({ ...values, ...extra, op });
        }}
      >
        {children}
        <B disabled={busy}>{label}</B>
      </form>
    );
  }
  const toast = msg && (
    <div
      role="status"
      className="fixed z-50 bottom-6 right-4 max-w-[90vw] rounded-xl bg-slate-900 text-white shadow-xl p-4 break-all"
    >
      {msg.startsWith("http") ? (
        <a className="underline" target="_blank" rel="noreferrer" href={msg}>
          Open secure demo link ↗
        </a>
      ) : (
        msg
      )}
      <button className="ml-4" onClick={() => say("")}>
        ×
      </button>
    </div>
  );
  if (!ready || link || !app)
    return (
      <div className="entry">
        {toast}
        <div className="max-w-lg w-full">
          {logo}
          <section className="mt-8">
            {!ready ? (
              "Connecting…"
            ) : link ? (
              <>
                {link.contract ? (
                  <>
                    <Terms c={link.contract} />
                    {link.done ? (
                      <h2>Confirmation recorded. Thank you.</h2>
                    ) : (
                      <>
                        <B
                          variant="outline"
                          onClick={() => run({ ...link, op: "pdf" })}
                        >
                          Download PDF
                        </B>
                        {form(
                          "accept",
                          <>
                            {link.kind === "sign" ? (
                              <Field
                                name="signature"
                                label="Type your full name to sign electronically"
                              />
                            ) : (
                              <h2>
                                Simulation ·{" "}
                                {link.kind === "pay"
                                  ? money(link.amount)
                                  : "DebiCheck mandate"}
                              </h2>
                            )}
                            <label>
                              <input type="checkbox" required /> I consent to
                              this{" "}
                              {link.kind === "sign"
                                ? "electronic agreement"
                                : "simulation"}
                              .
                            </label>
                          </>,
                          {
                            kind: link.kind,
                            id: link.id,
                            ticket: link.ticket,
                            agree: true,
                          },
                          "Confirm",
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <p>Customer link unavailable</p>
                )}
              </>
            ) : (
              <>
                <h1>Staff sign in</h1>
                <p>Leisure Travel International</p>
                {form(
                  "login",
                  <>
                    <Field label="Work email" name="email" type="email" />
                    <Field label="Password" name="password" type="password" />
                  </>,
                  {},
                  "Sign in →",
                )}
              </>
            )}
          </section>
        </div>
      </div>
    );
  const { me, staff, packages, leads, events, demo } = app,
    admin = ["admin", "superadmin"].includes(me.role),
    sales = admin || ["manager", "rep"].includes(me.role),
    root = me.role === "superadmin";
  function go(v: string, f = "All") {
    show(v);
    choose(f);
    select("");
    search("");
    drawer(false);
    change(null);
    say("");
  }
  const row = leads.find((l: any) => l.id === key),
    d = row?.data,
    ref = { id: key, revision: row?.revision };
  const owner = (id: string) => staff.find((s: any) => s.id === id);
  const scheduled = (d: any) =>
    d.consultations.some(
      (c: any) => c.outcome === "Scheduled" && Date.parse(c.when) > Date.now(),
    );
  const tests: Record<string, (d: any) => boolean> = {
    "Total leads": () => true,
    "New leads": (d) => d.status === "New",
    "Verified customers": (d) => !!d.verified,
    Consultations: scheduled,
    "Pending contracts": (d) => d.verified && !d.contract,
    "Awaiting signature": (d) => d.status === "Awaiting signature",
    "Signed contracts": (d) => !!d.contract?.signed,
    "Outstanding payments": (d) => d.balance > 0 && d.contract?.signed,
    Contracts: (d) => !!d.contract,
    Payments: (d) => !!d.contract?.signed,
  };
  const matches = (f: string) =>
    leads.filter(({ data }: any) => !tests[f] || tests[f](data));
  const signed = matches("Signed contracts");
  const months = Array.from({ length: 6 }, (_, i) => {
    const now = new Date(),
      m = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      name: m.toLocaleString("en", { month: "short" }),
      total: signed.reduce((n: number, { data }: any) => {
        const t = new Date(data.contract.signed);
        return (
          n +
          (m.getMonth() === t.getMonth() && t.getFullYear() === m.getFullYear()
            ? data.contract.package.price
            : 0)
        );
      }, 0),
    };
  });
  const nav: any = {
    Overview: LayoutDashboard,
    Leads: Users,
    Consultations: CalendarDays,
    Contracts: FileText,
    Payments: Wallet,
    Packages: Package,
    ...(admin && { Team: ShieldCheck }),
    Activity: History,
    ...(root && { Settings }),
  };
  const reps = staff
    .filter((s: any) => s.role === "rep" && s.enabled)
    .map((s: any) => ({ ...s, name: s.name + " · " + s.team }));
  function customer(v: any = {}) {
    return form(
      v.name ? "Edited" : "Created",
      <>
        {!v.name && me.role !== "rep" && (
          <Field name="owner_id" label="Representative" options={reps} />
        )}
        {["name", "email", "mobile", "address", "source", "notes"].map(
          (k, i) => (
            <Field
              key={k}
              name={k}
              value={v[k]}
              label={
                [
                  "Full name",
                  "Email",
                  "Mobile (+27…)",
                  "Residential address",
                  "Lead source",
                  "Notes",
                ][i]
              }
              optional={i === 5}
              type={i === 1 ? "email" : "text"}
            />
          ),
        )}
        <Field
          name="channel"
          label="Verify via"
          options={["Email", "SMS"]}
          value={v.channel}
        />
        <Field
          name="interest"
          label="Package"
          value={v.interest}
          options={packages
            .filter((p: any) => p.data.active)
            .map((p: any) => ({ id: p.id, name: p.data.name }))}
        />
      </>,
      ref,
      "Save customer",
    );
  }
  function history(id?: string) {
    return (
      <section>
        <h2>Recent activity</h2>
        {events
          .filter((e: any) => !id || e.lead_id === id)
          .slice(0, view === "Overview" ? 6 : 1000)
          .map((e: any) => (
            <div className="line" key={e.id}>
              <Clock size={16} />
              <div className="break-all">
                {e.action.split(" ").slice(0, -1).join(" ")} ·{" "}
                {short(e.action.split(" ").pop())}
                <p>
                  {owner(e.actor)?.name || e.actor || "Portal / system"} ·{" "}
                  {dt(e.happened)}
                </p>
              </div>
            </div>
          ))}
      </section>
    );
  }
  function open(id: string) {
    select(id);
    change(null);
    say("");
  }
  const filtered = matches(view)
    .filter(
      (l: any) =>
        (!tests[filter] || tests[filter](l.data)) &&
        [
          l.id,
          l.data.name,
          l.data.email,
          l.data.mobile,
          owner(l.owner_id)?.name,
          owner(l.owner_id)?.team,
          l.data.status,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a: any, b: any) =>
      sort === "Updated"
        ? 0
        : sort === "Created"
          ? b.created_at.localeCompare(a.created_at)
          : a.data[sort].localeCompare(b.data[sort]),
    );
  return (
    <div className={collapsed ? "compact" : ""}>
      {toast}
      <aside className={mobile ? "visibleNav" : ""}>
        {logo}
        <small>{app.settings.company}</small>
        {Object.keys(nav).map((v) => {
          const Icon = nav[v];
          return (
            <button
              title={v}
              key={v}
              className={view === v ? "active" : ""}
              onClick={() => go(v)}
            >
              <Icon size={19} />
              <span>{v}</span>
            </button>
          );
        })}
        <div className="mt-auto" />
        <button title="Password" onClick={() => go("Password")}>
          <Settings size={18} />
          <span>My password</span>
        </button>
        <button
          title="Sign out"
          onClick={async () => {
            sessionStorage.clear();
            await request({ op: "logout" }).catch(() => {});
            location.replace("/");
          }}
        >
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </aside>
      {mobile && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 bg-black/30 z-10 lg:hidden"
          onClick={() => drawer(false)}
        />
      )}
      <main>
        <header>
          <button
            aria-label="Menu"
            onClick={() =>
              innerWidth < 1024 ? drawer(!mobile) : toggle(!collapsed)
            }
          >
            <Menu />
          </button>
          <b className="mr-auto">{demo ? "Demo workspace" : "Workspace"}</b>
          <button aria-label="Refresh" onClick={() => run({ op: "load" })}>
            <RefreshCw size={17} />
          </button>
          <button title="Notifications" onClick={() => go("Notifications")}>
            <Bell size={20} />
          </button>
          <div className="avatar">{me.name[0]}</div>
          <div className="hidden sm:block">
            <b>{me.name}</b>
            <p>
              {me.role} {me.team}
            </p>
          </div>
        </header>
        <div className="max-w-[1500px] mx-auto p-4 md:p-8 space-y-5">
          <div className="flex justify-between items-center flex-wrap gap-3">
            <div>
              {row && <button onClick={() => open("")}>← {view}</button>}
              <h1>
                {row ? d.name : view === "Overview" ? "Sales overview" : view}
              </h1>
              <p>
                {row
                  ? "LTI-" + short(key) + " · " + d.status
                  : view === "Overview"
                    ? new Date().toLocaleDateString("en-GB", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : app.settings.company}
              </p>
            </div>
            {sales && !row && view !== "New lead" && (
              <B onClick={() => go("New lead")}>
                <Plus size={17} />
                New lead
              </B>
            )}
          </div>
          {row ? (
            <div className="grid xl:grid-cols-2 gap-5 items-start">
              <div className="space-y-5">
                <section>
                  <h2>Customer details</h2>
                  <b>
                    {d.email} · {d.mobile}
                  </b>
                  <p>{d.address}</p>
                  <p>
                    {owner(row.owner_id)?.name} {owner(row.owner_id)?.team} ·{" "}
                    {d.source}
                  </p>
                  <p>
                    {packages.find((x: any) => x.id === d.interest)?.data.name}{" "}
                    · {d.notes}
                  </p>
                  <p>
                    Created {dt(row.created_at)} · Updated {dt(row.updated_at)}
                  </p>
                  {sales && !d.contract && (
                    <details>
                      <summary>Edit customer</summary>
                      {customer(d)}
                    </details>
                  )}
                  {(admin || me.role === "manager") && (
                    <details>
                      <summary>Assignments</summary>
                      {form(
                        "Assigned",
                        <>
                          <Field
                            name="owner_id"
                            label="Representative"
                            options={reps}
                            value={row.owner_id}
                          />
                          {admin &&
                            ["finance", "compliance"].map((r) => (
                              <Field
                                key={r}
                                name={r + "_id"}
                                value={row[r + "_id"]}
                                options={staff.filter(
                                  (s: any) => s.role === r && s.enabled,
                                )}
                                label={r}
                                optional
                              />
                            ))}
                        </>,
                        ref,
                        "Save assignments",
                      )}
                    </details>
                  )}
                </section>
                <section>
                  <h2>Contact verification</h2>
                  <p>
                    {d.channel} · {dt(d.verified)} · Confirms contact possession
                    only. Legal identity remains unchecked.
                  </p>
                  {sales && !d.contract && (
                    <>
                      <B
                        variant="outline"
                        onClick={() => run({ ...ref, op: "Send code" })}
                      >
                        Send code
                      </B>
                      {form(
                        "Verify",
                        <Field name="code" label="Six-digit code" />,
                        ref,
                      )}
                    </>
                  )}
                </section>
                <section>
                  <h2>Consultations</h2>
                  {d.consultations.map((c: any, i: number) => (
                    <article key={i}>
                      <b>
                        {dt(c.when)} · {c.outcome}
                      </b>
                      <p>
                        {c.notes} {c.followup}
                      </p>
                      <p>Consent {c.consent ? "recorded" : "absent"}</p>
                      {c.attached && (
                        <>
                          <p>
                            Simulated transcript — Customer requested package
                            details.
                          </p>
                          <B
                            onClick={() =>
                              speechSynthesis.speak(
                                new SpeechSynthesisUtterance(
                                  "Customer requested package details.",
                                ),
                              )
                            }
                          >
                            Play simulated recording
                          </B>
                        </>
                      )}
                    </article>
                  ))}
                  {sales && (
                    <details>
                      <summary>Add consultation or outcome</summary>
                      {form(
                        "Consultation",
                        <>
                          <Field
                            name="when"
                            label="Meeting time"
                            type="datetime-local"
                          />
                          <Field
                            name="outcome"
                            label="Outcome"
                            options={[
                              "Scheduled",
                              "Completed",
                              "Follow up",
                              "Cancelled",
                            ]}
                          />
                          <Field name="notes" label="Notes" optional />
                          <Field name="followup" label="Next action" optional />
                          <Field
                            type="checkbox"
                            label="Customer consents to recording and transcription"
                            name="consent"
                          />
                          {demo && (
                            <Field
                              type="checkbox"
                              label="Attach simulated recording and transcript"
                              name="attach"
                            />
                          )}
                        </>,
                        ref,
                        "Record consultation",
                      )}
                    </details>
                  )}
                </section>
              </div>
              <div className="space-y-5">
                <section>
                  <h2>Agreement</h2>
                  {d.contract ? (
                    <>
                      <Terms c={d.contract} />
                      <B onClick={() => run({ ...ref, op: "pdf" })}>
                        Download PDF
                      </B>
                      {sales && !d.contract.signed && (
                        <B
                          variant="ghost"
                          onClick={() => run({ ...ref, op: "Resend" })}
                        >
                          Secure Send again
                        </B>
                      )}
                    </>
                  ) : sales && d.verified ? (
                    form(
                      "Issue",
                      <Field
                        label="Payment method"
                        name="method"
                        options={["Card link", "DebiCheck", "Transfer"]}
                      />,
                      ref,
                      "Secure Send for signature",
                    )
                  ) : (
                    <p>Pending verified contact and issue</p>
                  )}
                </section>
                {d.contract && (
                  <section>
                    <h2>Payments · {d.payment}</h2>
                    <b>{money(d.balance)} outstanding</b>
                    <p>DebiCheck · {d.mandate}</p>
                    {d.history.map((h: any) => (
                      <p key={h.reference}>
                        {dt(h.date)} · {money(h.amount)} · {h.reference}
                      </p>
                    ))}
                    {demo &&
                      d.contract.signed &&
                      d.balance > 0 &&
                      me.role !== "compliance" && (
                        <>
                          {form(
                            "Payment request",
                            <Field
                              type="number"
                              name="amount"
                              label="Simulated amount"
                            />,
                            ref,
                            "Create payment link",
                          )}
                          <B
                            variant="outline"
                            onClick={() =>
                              run({ ...ref, op: "Mandate request" })
                            }
                          >
                            Simulate DebiCheck request
                          </B>
                        </>
                      )}
                  </section>
                )}
                {history(key)}
              </div>
            </div>
          ) : view === "Overview" ? (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {Object.keys(tests)
                  .slice(0, 8)
                  .map((f, i) => {
                    const Icon = [
                      Users,
                      UserPlus,
                      ShieldCheck,
                      CalendarDays,
                      FileText,
                      Stamp,
                      TrendingUp,
                      Wallet,
                    ][i];
                    return (
                      <button
                        key={f}
                        className="metric"
                        onClick={() => go("Leads", f)}
                      >
                        <Icon size={20} />
                        <ChevronRight className="float-right" size={16} />
                        <strong>{matches(f).length}</strong>
                        {f}
                      </button>
                    );
                  })}
              </div>
              <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
                <section>
                  <h2>Monthly sales</h2>
                  <p>
                    Signed value ·{" "}
                    {Math.round((signed.length * 100) / (leads.length || 1))}%
                    conversion
                  </p>
                  <div className="flex h-52 items-end justify-around border-b mt-6">
                    {months.map((m) => (
                      <div
                        className="text-center text-xs h-full flex flex-col justify-end items-center"
                        key={m.name}
                      >
                        {money(m.total)}
                        <div
                          className="w-6 md:w-10 rounded-t-md bg-blue-600 my-2"
                          style={{
                            height:
                              3 +
                              (145 * m.total) /
                                Math.max(1, ...months.map((n) => n.total)),
                          }}
                        />
                        {m.name}
                      </div>
                    ))}
                  </div>
                </section>
                <section>
                  <h2>Outstanding actions</h2>
                  {[
                    "New leads",
                    "Consultations",
                    "Awaiting signature",
                    "Outstanding payments",
                  ].map((f) => (
                    <button
                      key={f}
                      className="line w-full"
                      onClick={() => go("Leads", f)}
                    >
                      {f}
                      <b className="ml-auto">{matches(f).length}</b>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </section>
              </div>
              {(admin || me.role === "manager") && (
                <section>
                  <h2>Representative performance</h2>
                  {reps.map((r: any) => (
                    <button
                      className="line w-full"
                      key={r.id}
                      onClick={() => {
                        go("Leads");
                        search(r.name.split(" · ")[0]);
                      }}
                    >
                      {r.name}
                      <b className="ml-auto">
                        {signed.filter((l: any) => l.owner_id === r.id).length}{" "}
                        signed /{" "}
                        {leads.filter((l: any) => l.owner_id === r.id).length}{" "}
                        leads
                      </b>
                    </button>
                  ))}
                </section>
              )}
              {history()}
            </>
          ) : view === "New lead" ? (
            <section>{customer()}</section>
          ) : view === "Activity" ? (
            history()
          ) : view === "Notifications" ? (
            <section>
              {leads
                .filter((l: any) => !l.data.contract?.signed || l.data.balance)
                .map((l: any) => (
                  <button
                    className="line w-full"
                    key={l.id}
                    onClick={() => open(l.id)}
                  >
                    {l.data.name} ·{" "}
                    {l.data.contract?.signed
                      ? "Outstanding payment"
                      : l.data.status}
                  </button>
                ))}
              <p>End of notifications</p>
            </section>
          ) : view === "Password" ? (
            <section>
              {form(
                "Password",
                <Field
                  type="password"
                  name="password"
                  label="New password (12+ characters)"
                />,
                {},
                "Update password",
              )}
            </section>
          ) : view === "Settings" ? (
            <section>
              {form(
                "Configure",
                <Field
                  name="company"
                  label="Company name"
                  value={app.settings.company}
                />,
                {},
                "Save settings",
              )}
            </section>
          ) : view === "Team" || view === "Packages" ? (
            <section>
              {admin && !(view === "Team" && demo) && (
                <B onClick={() => change({})}>
                  {view === "Team" ? "Invite staff" : "Add package"}
                </B>
              )}
              {edit &&
                (view === "Team"
                  ? form(
                      "Staff",
                      <>
                        {!edit.id && (
                          <Field name="email" label="Work email" type="email" />
                        )}
                        <Field
                          name="name"
                          label="Full name"
                          value={edit.name}
                        />
                        <Field
                          name="team"
                          label="Team"
                          value={edit.team}
                          optional
                        />
                        <Field
                          name="role"
                          label="Role"
                          options={[
                            "rep",
                            "manager",
                            "finance",
                            "compliance",
                            ...(root ? ["admin", "superadmin"] : []),
                          ]}
                          value={edit.role}
                        />
                        <Field
                          type="checkbox"
                          label="Enabled"
                          name="enabled"
                          value={edit.enabled ?? true}
                        />
                      </>,
                      { id: edit.id },
                      "Save staff",
                    )
                  : form(
                      "Package",
                      <>
                        {[
                          "name",
                          "description",
                          "months",
                          "price",
                          "deposit",
                          "monthly",
                          "terms",
                          "benefits",
                          "conditions",
                          "active",
                        ].map((k, i) => (
                          <Field
                            key={k}
                            name={k}
                            label={k}
                            type={
                              i === 9
                                ? "checkbox"
                                : i >= 2 && i <= 5
                                  ? "number"
                                  : "text"
                            }
                            value={edit.data?.[k]}
                          />
                        ))}
                      </>,
                      { id: edit.id },
                      "Save package",
                    ))}
              {(view === "Team" ? staff : packages).map((x: any) => (
                <div className="line" key={x.id}>
                  <div>
                    {x.data ? (
                      <>
                        <b>
                          {x.data.name} · {money(x.data.price)}
                        </b>
                        <p>
                          {x.data.description} ·{" "}
                          {x.data.active ? "Active" : "Inactive"}
                        </p>
                      </>
                    ) : (
                      <>
                        <b>{x.name}</b>
                        <p>
                          {x.role} · {x.team} {x.enabled ? "" : "Disabled"}
                        </p>
                      </>
                    )}
                  </div>
                  {admin &&
                    x.id !== me.id &&
                    (root || !["admin", "superadmin"].includes(x.role)) && (
                      <B
                        className="ml-auto"
                        variant="outline"
                        onClick={() => {
                          change(null);
                          setTimeout(() => change(x), 20);
                          scrollTo(0, 0);
                        }}
                      >
                        Edit
                      </B>
                    )}
                </div>
              ))}
            </section>
          ) : (
            <section>
              <div className="flex gap-3 flex-wrap items-center">
                <Search size={18} />
                <input
                  className="flex-1 min-w-40"
                  placeholder="Search records"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Filter"
                  value={filter}
                  onChange={(e) => choose(e.target.value)}
                >
                  {["All", ...Object.keys(tests)].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <select
                  aria-label="Sort"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  {["Updated", "Created", "name", "status"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </div>
              <div className="overflow-auto">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Customer",
                        "Representative",
                        "Status",
                        "Next meeting",
                        "Balance",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((l: any) => (
                      <tr key={l.id} onClick={() => open(l.id)}>
                        <td>
                          <button onClick={() => open(l.id)}>
                            {l.data.name}
                          </button>
                          <p>{short(l.id)}</p>
                        </td>
                        <td>{owner(l.owner_id)?.name || "Assigned"}</td>
                        <td>
                          <span className="badge">{l.data.status}</span>
                        </td>
                        <td>
                          {dt(
                            l.data.consultations.find(
                              (c: any) =>
                                c.outcome === "Scheduled" &&
                                Date.parse(c.when) > Date.now(),
                            )?.when,
                          )}
                        </td>
                        <td>{l.data.contract ? money(l.data.balance) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>{filtered.length} records</p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
