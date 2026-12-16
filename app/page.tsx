"use client";
import {
  Finder,
  LeadViews,
  Reports,
  Performance,
  Audit,
  Setup,
} from "../components/operations";
import { contact, nextAction, stageName, attention, overdue } from "./insights";
import { Brand } from "../components/brand";
import { Desk } from "../components/desk";
import { Copy } from "../components/journey";
import {
  Documents,
  CustomerCollect,
  Experience,
} from "../components/documents";
import { line, blocked, status } from "./experience";
import { FolderLock } from "lucide-react";
import { Portal } from "../components/portal";
import { OTP, JourneyLoader, type Stage } from "../components/journey";
import { CalendarCentre } from "../components/calendar";
import { useState, useEffect, useRef } from "react";
import {
  CalendarClock,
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
  <div className="identity">
    <Brand />
    <strong>LTI Connect · V0.3</strong>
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
function session(value?: string) {
  try {
    if (value === "") sessionStorage.removeItem("session");
    else if (value) sessionStorage.setItem("session", value);
    return sessionStorage.getItem("session");
  } catch {
    return null;
  }
}
export default function Home() {
  const [creating, create] = useState(false);
  const [focus, point] = useState<any>({});
  const [copy, setCopy] = useState<any>({});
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
  const [operation, processing] = useState<Stage | null>(null),
    lock = useRef(false);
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
      a.download = "LTI-" + body.op + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return {};
    }
    const result = await res.json();
    if (result.error) throw Error(result.error);
    return result;
  }
  async function run(body: any, t = token) {
    if (lock.current) return;
    lock.current = true;
    const stage: Stage | undefined = (
      {
        Verify: "verify",
        Created: "profile",
        "Generate pack": "pack",
        "Send pack": "pack",
        Prepare: "membership",
        Issue: "contract",
        Resend: "contract",
        "Meeting invitation": "meeting",
        "Meeting reminder": "meeting",
      } as Record<string, Stage>
    )[body.op];
    if (stage) processing(stage);
    let response: any = {};
    wait(true);
    say("");
    try {
      if (body.op === "login") {
        t = (await request(body)).token;
        auth(t);
        session(t);
      } else if (body.op !== "load") {
        const r = await request(body, t);
        if (["pdf", "certificate", "packPdf"].includes(body.op)) return;

        response = r;
        say(
          r.message ||
            (["Created", "Verify", "Generate pack", "Send pack"].includes(
              body.op,
            ) &&
              stage &&
              line(app.settings.experience?.copy, stage, true)) ||
            "Saved",
        );
        change(null);
        if (body.op === "Created") create(false);
      }
      set(await request({ op: "load" }, t));
      return { ok: true, ...response };
    } catch (e: any) {
      if (["Verify", "Resend", "Issue"].includes(body.op))
        try {
          set(await request({ op: "load" }, t));
        } catch {}
      say(e.message);
      if (
        e.message === "Sign in again" ||
        e.message === "Account unavailable"
      ) {
        set(null);
        session("");
      }
      return { ok: false, error: e.message };
    } finally {
      processing(null);
      lock.current = false;
      wait(false);
      start(true);
    }
  }
  useEffect(() => {
    const fragment = location.hash.slice(1),
      [kind, id, ticket] = fragment.split("/");
    if (
      ticket &&
      [
        "collect",
        "sign",
        "pay",
        "mandate",
        "receipt",
        "meeting",
        "pack",
      ].includes(kind)
    ) {
      request({ op: "copy" }, "")
        .then(setCopy)
        .catch(() => {});
      portal({ kind, id, ticket });
      start(true);
      return;
    }
    const invite = new URLSearchParams(fragment).get("access_token");
    if (invite) {
      window.history.replaceState(null, "", "/");
      session(invite);
      show("Password");
    }
    const t = session();
    if (t) {
      auth(t);
      run({ op: "load" }, t);
    } else start(true);
  }, []);
  useEffect(() => {
    if (!app || link || !token) return;
    const sync = () => {
      if (
        document.visibilityState === "visible" &&
        !document.querySelector("dialog[open]") &&
        !lock.current
      )
        void run({ op: "load" }, token);
    };
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [!!app, token, link]);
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
  if (link)
    return (
      <Copy.Provider value={copy}>
        {link.kind === "collect" ? (
          <CustomerCollect access={link} request={request} />
        ) : (
          <Portal access={link} request={request} />
        )}
      </Copy.Provider>
    );
  if (!ready) return <JourneyLoader stage="welcome" />;
  if (!app)
    return (
      <div className="entry">
        {toast}
        <div className="max-w-lg w-full">
          {logo}
          <section className="mt-8">
            <>
              {" "}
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
          </section>
        </div>
      </div>
    );
  const { me, staff, packages, leads, events, demo } = app,
    admin = ["admin", "superadmin"].includes(me.role),
    sales = admin || ["manager", "rep"].includes(me.role),
    root = me.role === "superadmin";
  function go(v: string, f = "All") {
    create(false);
    point({});
    window.scrollTo(0, 0);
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
    "New prospects": (d) => d.status === "New",
    "Verified customers": (d) => !!d.verified,
    Consultations: scheduled,
    "Pending contracts": (d) => d.verified && !d.contract,
    "Awaiting signature": (d) => d.status === "Awaiting signature",
    "Signed contracts": (d) => !!d.contract?.signed,
    "Outstanding payments": (d) =>
      d.balance > 0 && d.contract?.state !== "Draft",
    Customers: (d) => !!d.verified,
    "Welcome Packs": (d) => !!d.pack || !!d.contract?.signed,
    Compliance: (d) => !!d.documents?.length || !!d.verified || !!d.contract,
    "New today": (d) => false,
    "Completed sales": (d) => !!d.closed,
    "Active pipeline": (d) => !d.closed,
    "Outstanding documents": (d) => d.documents?.some(blocked),
    Contracts: (d) => !!d.contract,
    Payments: (d) => !!d.contract && d.contract.state !== "Draft",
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
  const audit = admin || me.role === "compliance";
  const labels: any = {
    Overview: "Dashboard",
    Payments: "Payments",
    Team: "Users & Teams",
    Activity: "Audit Log",
    Packages: "Products & memberships",
  };
  const nav: any = {
    Overview: LayoutDashboard,
    Leads: Users,
    Customers: UserPlus,
    ...(sales && { "Calendar & Meetings": CalendarClock }),
    "Document Centre": FolderLock,
    Contracts: FileText,
    Payments: Wallet,
    "Welcome Packs": Package,
    ...(audit && { Compliance: ShieldCheck }),
    Reports: TrendingUp,
    Settings,
  };
  function visit(id: string, type: string, target: string) {
    go("Leads");
    open(id);
    point({ type, target });
    requestAnimationFrame(() =>
      document
        .getElementById("hit-" + target)
        ?.scrollIntoView({ block: "center" }),
    );
  }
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
        {Object.entries({
          alternative: "Alternative telephone",
          suburb: "Suburb",
          postalCode: "Postal code",
          identity: "Fictional ID (ID-…)",
          passport: "Fictional passport (PP-…)",
          lastContact: "Last contact date",
        }).map(([k, label]) => (
          <Field
            key={k}
            name={k}
            type={k === "lastContact" ? "date" : "text"}
            optional
            label={label}
            value={v[k]}
          />
        ))}
        {!v.name && (admin || me.role === "manager") && (
          <details>
            <summary>Duplicate review · Managers only</summary>
            <p>
              Check matching records first. Only distinct customers sharing a
              name and address may proceed.
            </p>
            <Field
              name="reviewed"
              type="checkbox"
              optional
              label="Reviewed as separate customers"
            />
            <Field name="reason" optional label="Reason for separate record" />
          </details>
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
  function open(id: string, profile = false) {
    if (profile) {
      show("Leads");
      choose("All");
      search("");
    }
    window.scrollTo(0, 0);
    point({});
    select(id);
    change(null);
    say("");
  }
  const filtered = matches(view)
    .filter(
      (l: any) =>
        (filter !== "Management attention" ||
          attention(l, app.settings.experience?.days)) &&
        (filter !== "Overdue leads" ||
          overdue(l, app.settings.experience?.days)) &&
        (filter === "New today"
          ? new Date(l.created_at).toDateString() === new Date().toDateString()
          : !tests[filter] || tests[filter](l.data)) &&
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
    <Copy.Provider value={app.settings.experience?.copy}>
      <div className={collapsed ? "compact" : ""}>
        {toast}
        {creating && sales && (
          <div
            className="leadOverlay"
            onKeyDown={(e) => {
              if (e.key === "Escape") create(false);
            }}
          >
            <section role="dialog" aria-modal="true" aria-label="Create lead">
              <button
                autoFocus
                className="float-right"
                onClick={() => create(false)}
              >
                Close ✕
              </button>
              <h2>Create lead</h2>
              <p>
                Fictional data only. Phone, email and identifier checks cover
                all teams.
              </p>
              {customer()}
            </section>
          </div>
        )}
        <aside inert={creating} className={mobile ? "visibleNav" : ""}>
          {logo}
          <small>{app.settings.company}</small>
          {sales && (
            <button
              title="New Lead"
              className="newlead"
              onClick={() => {
                drawer(false);
                say("");
                create(true);
              }}
            >
              <Plus size={19} />
              <span>New Lead</span>
            </button>
          )}
          {Object.keys(nav).map((v) => {
            const Icon = nav[v],
              group = (
                {
                  Overview: "Operations",
                  Reports: "Business intelligence",
                  Settings: "Administration",
                } as any
              )[v];
            return (
              <div key={v}>
                {group && <small>{group}</small>}
                <button
                  title={labels[v] || v}
                  className={"w-full " + (view === v ? "active" : "")}
                  onClick={() => go(v)}
                >
                  <Icon size={18} />
                  <span>{labels[v] || v}</span>
                </button>
              </div>
            );
          })}
          <div className="mt-auto" />
          <button
            title="Sign out"
            onClick={async () => {
              session("");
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
        <main inert={creating}>
          {operation && <JourneyLoader stage={operation} compact light />}
          <header>
            <button
              aria-label="Menu"
              onClick={() =>
                innerWidth < 1024 ? drawer(!mobile) : toggle(!collapsed)
              }
            >
              <Menu />
            </button>
            <Finder {...{ app, visit, request }} />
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
          <p className="px-5 py-2 !m-0 !text-xs bg-blue-50">
            V0.3 · Fictional data only. Browser restrictions are simulated and
            do not constitute production authorisation.
          </p>
          <div className="max-w-[1500px] mx-auto p-4 md:p-8 space-y-5">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <div>
                {!row &&
                  [
                    "Team",
                    "Activity",
                    "Journey Experience",
                    "Packages",
                    "Password",
                  ].includes(view) && (
                    <button onClick={() => go("Settings")}>← Settings</button>
                  )}
                {row && <button onClick={() => open("")}>← {view}</button>}
                <h1>{row ? d.name : labels[view] || view}</h1>
                <p>
                  {row
                    ? "LTI-" +
                      short(key) +
                      " · " +
                      d.status +
                      (d.verified ? " · CUS-" + short(key) : "") +
                      (d.contract?.signed ? " · MEM-" + short(key) : "")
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
            </div>
            {admin && view === "Journey Experience" && !row ? (
              <Experience {...{ app, run }} />
            ) : view === "Document Centre" && !row ? (
              <Documents {...{ app, run, open }} />
            ) : view === "Calendar & Meetings" && !row ? (
              <CalendarCentre {...{ app, run, open }} />
            ) : row ? (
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
                      {
                        packages.find((x: any) => x.id === d.interest)?.data
                          .name
                      }{" "}
                      · {d.notes}
                    </p>
                    <p>
                      Created {dt(row.created_at)} · Updated{" "}
                      {dt(row.updated_at)}
                    </p>
                    {audit && d.reviewReason && (
                      <p>Duplicate review · {d.reviewReason}</p>
                    )}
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
                      {d.channel} · {dt(d.verified)} · Confirms contact
                      possession only. Legal identity remains unchecked.
                    </p>
                    {sales && !d.contract && (
                      <>
                        <B
                          variant="outline"
                          onClick={() => run({ ...ref, op: "Send code" })}
                        >
                          Send simulated registration code
                        </B>
                        {form("Verify", <OTP />, ref)}
                      </>
                    )}
                  </section>
                  <Documents
                    {...{ app, run, open }}
                    profile={row}
                    key={"docs" + key}
                  />
                  <CalendarCentre
                    {...{ app, run, open }}
                    initial={focus.type === "Meeting" ? focus.target : ""}
                    profile={key}
                    key={key + (focus.target || "")}
                  />
                </div>
                <div className="space-y-5">
                  <div
                    id={
                      focus.type === "Contract"
                        ? "hit-" + focus.target
                        : undefined
                    }
                  />
                  <Desk
                    d={d}
                    sales={sales}
                    key={key}
                    send={(body: any) => run({ ...ref, ...body })}
                  />
                  {d.contract && (
                    <section>
                      <h2 id={"hit-" + key}>Payments · {d.payment}</h2>
                      <b>{money(d.balance)} outstanding</b>
                      <p>DebiCheck · {d.mandate}</p>
                      {d.history.map((h: any) => (
                        <p id={"hit-" + h.reference} key={h.reference}>
                          {dt(h.date)} · {money(h.amount)} · {h.reference}
                        </p>
                      ))}
                      {demo &&
                        !d.closed &&
                        !d.correction &&
                        d.contract.state !== "Draft" &&
                        me.role !== "compliance" && (
                          <>
                            {d.balance > 0 &&
                              form(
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
                              disabled={d.mandate === "Approved"}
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
                  {audit && history(key)}
                </div>
              </div>
            ) : view === "Reports" ? (
              <Reports app={app} />
            ) : view === "Overview" ? (
              <>
                <Performance {...{ app, go }} total={months[5].total} />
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
                {sales && (
                  <CalendarCentre
                    {...{ app, run, open }}
                    dashboard
                    visit={() => go("Calendar & Meetings")}
                  />
                )}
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
                      "New prospects",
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
                          {
                            signed.filter((l: any) => l.owner_id === r.id)
                              .length
                          }{" "}
                          signed /{" "}
                          {leads.filter((l: any) => l.owner_id === r.id).length}{" "}
                          leads
                        </b>
                      </button>
                    ))}
                  </section>
                )}
              </>
            ) : view === "Activity" ? (
              audit && <Audit app={app} />
            ) : view === "Notifications" ? (
              <section>
                {leads.flatMap((r: any) =>
                  (r.data.documents || []).map((q: any) => (
                    <button
                      key={q.key}
                      className="line w-full"
                      onClick={() => open(r.id, true)}
                    >
                      {r.data.name} · {status(q)} · {q.events[0].event}
                      {blocked(q) ? " · Mandatory documents outstanding" : ""}
                      {!q.revoked &&
                      status(q) !== "Approved" &&
                      Date.parse(q.expires) > Date.now() &&
                      Date.parse(q.expires) - Date.now() < 172800000
                        ? " · Request approaching expiry"
                        : ""}
                    </button>
                  )),
                )}
                {leads
                  .filter((l: any) => l.data.status)
                  .map((l: any) => (
                    <button
                      className="line w-full"
                      key={l.id}
                      onClick={() => open(l.id)}
                    >
                      {l.data.name} ·{" "}
                      {l.data.closed
                        ? "Sale closed · Welcome pack delivered"
                        : l.data.contract?.signed
                          ? "Onboarding pending"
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
              <Setup {...{ app, run, go, open }}>
                {root &&
                  form(
                    "Configure",
                    <Field
                      name="company"
                      label="Company name"
                      value={app.settings.company}
                    />,
                    {},
                    "Save settings",
                  )}
              </Setup>
            ) : view === "Team" || view === "Packages" ? (
              <section>
                {view === "Team" && admin && (
                  <>
                    <p>
                      Assign a manager by matching their team name to their
                      representatives. Clear Enabled to deactivate without
                      deleting history. Invitations and access resets are
                      simulated only.
                    </p>
                    <details>
                      <summary>Add user · simulate invitation</summary>
                      {form(
                        "experience",
                        <>
                          <Field name="display" label="Fictional staff name" />
                          <Field
                            name="position"
                            label="Role"
                            options={[
                              "rep",
                              "manager",
                              "finance",
                              "compliance",
                            ]}
                          />
                          <Field name="group" label="Team" />
                        </>,
                        { staffAction: "invite" },
                        "Simulate invitation",
                      )}
                    </details>
                    {app.settings.experience?.staffLog?.map((a: any) => (
                      <p key={a.at}>
                        {a.text} · {dt(a.at)}
                      </p>
                    ))}
                  </>
                )}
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
                            <Field
                              name="email"
                              label="Work email"
                              type="email"
                            />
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
                  <div className="line flex-wrap" key={x.id}>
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
                      view === "Team" &&
                      x.id !== me.id &&
                      (root || !["admin", "superadmin"].includes(x.role)) && (
                        <button
                          className="text-blue-700"
                          onClick={() =>
                            run({
                              op: "experience",
                              staffAction: "reset",
                              staffId: x.id,
                            })
                          }
                        >
                          Simulate reset
                        </button>
                      )}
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
                <LeadViews
                  key={view}
                  app={app}
                  open={open}
                  remember={view === "Leads"}
                  rows={filtered}
                  clear={() => {
                    search("");
                    choose("All");
                    order("Updated");
                  }}
                >
                  {(visible: any[]) => (
                    <div className="overflow-auto">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Customer",
                              "Representative",
                              "Status",
                              "Contact",
                              "Team",
                              "Sales stage",
                              "Last contact",
                              "Next scheduled action",
                              "Outstanding requirements",
                              "Created",
                              "Balance",
                            ].map((h) => (
                              <th key={h}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((l: any) => (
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
                                {l.data.mobile}
                                <p>{l.data.email}</p>
                              </td>
                              <td>{owner(l.owner_id)?.team || "—"}</td>
                              <td>{stageName(l.data)}</td>
                              <td>{dt(contact(l.data))}</td>
                              <td>{dt(nextAction(l.data))}</td>
                              <td>
                                {[
                                  l.data.documents?.some(blocked) &&
                                    "Documents",
                                  l.data.balance > 0 && "Payment",
                                  l.data.contract &&
                                    !l.data.contract.signed &&
                                    "Signature",
                                  !l.data.verified && "Verification",
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </td>
                              <td>{dt(l.created_at)}</td>
                              <td>
                                {l.data.contract ? money(l.data.balance) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </LeadViews>
              </section>
            )}
          </div>
        </main>
      </div>
    </Copy.Provider>
  );
}
