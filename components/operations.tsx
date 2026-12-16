"use client";
import { useState, useEffect } from "react";
import { attention, facets, matchRecord, overdue } from "../app/insights";
import { blocked } from "../app/experience";
import { Brand } from "./brand";
import { communications, mandatory } from "../app/journey";
export function Finder({ app, visit }: any) {
  const [q, set] = useState(""),
    [term, ready] = useState("");
  useEffect(() => {
    const t = setTimeout(() => ready(q.trim()), 120);
    return () => clearTimeout(t);
  }, [q]);
  let groups: any = {},
    error = false;
  try {
    if (term)
      for (const l of app.leads)
        for (const m of matchRecord(l, term))
          (groups[m.type] ??= []).push({ ...m, l });
  } catch {
    error = true;
  }
  return (
    <div
      className="finder"
      onKeyDown={(e) => {
        if (e.key === "Escape") set("");
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set("");
      }}
    >
      <input
        aria-label="Global search"
        type="search"
        placeholder="Search customers, leads, references…"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {q.trim() && (
        <section>
          {q.trim() !== term
            ? "Searching…"
            : error
              ? "Search unavailable. Refresh and retry."
              : !Object.keys(groups).length
                ? "No matching records"
                : Object.keys(groups).map((k) => (
                    <div key={k}>
                      <small>
                        {k} · {groups[k].length}
                      </small>
                      {groups[k].map((m: any, i: number) => (
                        <button
                          className="line w-full text-left"
                          key={i}
                          onClick={() => {
                            set("");
                            visit(m.l.id, k, m.id);
                          }}
                        >
                          {m.l.data.name} · {m.detail}{" "}
                          {m.exact ? " · ID ••••" : ""} ·{" "}
                          {app.staff.find((s: any) => s.id === m.l.owner_id)
                            ?.name || "Assigned"}
                        </button>
                      ))}
                    </div>
                  ))}
        </section>
      )}
    </div>
  );
}
export function Controls({ data, filters, set }: any) {
  return (
    <div className="fields">
      {Object.keys(data).map((k) => (
        <label key={k}>
          {k}
          <select
            value={filters[k] || ""}
            onChange={(e) => set({ ...filters, [k]: e.target.value })}
          >
            <option value="">All</option>
            {Array.from(new Set<string>(data[k]))
              .sort()
              .map((v) => (
                <option key={v}>{v}</option>
              ))}
          </select>
        </label>
      ))}
    </div>
  );
}
export function LeadViews({ app, rows, clear, children }: any) {
  const [view, change] = useState("List View"),
    [filters, set] = useState<any>({}),
    [page, jump] = useState(0);
  const days = app.settings.experience?.days;
  const data: any = {};
  const records = rows
    .map((l: any) => {
      const f: any = facets(l, app);
      for (const k in f) {
        f[k] = f[k].filter(Boolean);
        if (!f[k].length) f[k] = ["None"];
        (data[k] ??= []).push(...f[k]);
      }
      return { l, f };
    })
    .filter(
      ({ l, f }: any) =>
        Object.keys(filters).every(
          (k) => !filters[k] || f[k].includes(filters[k]),
        ) &&
        (view !== "Unassigned Leads" || !l.owner_id) &&
        (view !== "Attention Required" || attention(l, days)),
    );
  const group =
    view === "By Representative"
      ? "Representative"
      : view === "By Team"
        ? "Team"
        : view === "Pipeline View"
          ? "Status"
          : "";
  const n = Math.min(page, Math.max(0, Math.ceil(records.length / 12) - 1));
  function pick(v: string) {
    change(v);
    jump(0);
  }
  const drill = (x: any) => {
    set({ ...filters, ...x });
    pick("List View");
  };
  return (
    <>
      <div className="tabs">
        {[
          "List View",
          "By Representative",
          "By Team",
          "Pipeline View",
          "Unassigned Leads",
          "Attention Required",
        ].map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => pick(v)}>
            {v}
          </button>
        ))}
      </div>
      <Controls
        data={data}
        filters={filters}
        set={(f: any) => {
          set(f);
          jump(0);
        }}
      />
      <button
        className="text-blue-700 my-3"
        onClick={() => {
          clear();
          set({});
          pick("List View");
        }}
      >
        Clear Filters
      </button>{" "}
      · {records.length} records
      {group ? (
        <div className="fields">
          {Array.from(
            new Set<string>(records.map((a: any) => a.f[group][0])),
          ).map((v) => {
            const subset = records.filter((a: any) => a.f[group][0] === v);
            return (
              <article key={v}>
                <button
                  className="font-bold text-blue-800"
                  onClick={() => drill({ [group]: v })}
                >
                  {v} · {subset.length}
                </button>
                {group !== "Status" &&
                  Array.from(
                    new Set<string>(subset.map((a: any) => a.l.data.status)),
                  ).map((s) => (
                    <button
                      className="line w-full"
                      key={s}
                      onClick={() => drill({ [group]: v, Status: s })}
                    >
                      {s} ·{" "}
                      {subset.filter((a: any) => a.l.data.status === s).length}
                    </button>
                  ))}
              </article>
            );
          })}
        </div>
      ) : (
        <>
          {children(records.slice(n * 12, n * 12 + 12).map((a: any) => a.l))}
          {records.length > 12 && (
            <div className="tabs">
              <button disabled={!n} onClick={() => jump(n - 1)}>
                Previous
              </button>{" "}
              Page {n + 1} of {Math.ceil(records.length / 12)}{" "}
              <button
                disabled={(n + 1) * 12 >= records.length}
                onClick={() => jump(n + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
export function Performance({ app, go, total }: any) {
  const { leads, staff } = app,
    config = app.settings.experience || {},
    target = config.target;
  const groups = (key: string) =>
    Array.from(
      new Set<string>(
        staff
          .filter((s: any) => s.role === "rep")
          .map((s: any) => s[key])
          .filter(Boolean),
      ),
    ).map((name) => {
      const rows = leads.filter(
        (r: any) => staff.find((s: any) => s.id === r.owner_id)?.[key] === name,
      );
      return (
        <p key={name}>
          {name} · {rows.length} leads ·{" "}
          {rows.filter((r: any) => r.data.contract?.signed).length} signed
        </p>
      );
    });
  return (
    <section>
      <h2>Pipeline & priorities</h2>
      <div className="fields">
        {[
          "Active pipeline",
          "Outstanding documents",
          "Overdue leads",
          "Management attention",
        ].map((k) => (
          <button key={k} className="metric" onClick={() => go("Leads", k)}>
            {k}
            <strong>
              {
                leads.filter((l: any) =>
                  k === "Active pipeline"
                    ? !l.data.closed
                    : k === "Outstanding documents"
                      ? l.data.documents?.some(blocked)
                      : k === "Overdue leads"
                        ? overdue(l, config.days)
                        : attention(l, config.days),
                ).length
              }
            </strong>
          </button>
        ))}
      </div>
      <p>
        Overdue includes missed meetings, past document deadlines or{" "}
        {config.days || 7} days without recorded contact.
      </p>
      {["admin", "superadmin"].includes(app.me.role) && (
        <>
          <h3>Monthly sales target</h3>
          <p>
            {target
              ? "R " +
                total.toLocaleString() +
                " / R " +
                target.toLocaleString() +
                " · " +
                Math.round((total * 100) / target) +
                "%"
              : "Not set · Configure in Settings → Workflow"}
          </p>
        </>
      )}
      <h3>Team performance</h3>
      {groups("team")}
      {!staff.some((s: any) => s.role === "rep") && (
        <p>Limited to assigned records</p>
      )}
    </section>
  );
}
export function Audit({ app }: any) {
  const [f, set] = useState<any>({});
  const rows = app.events.map((e: any) => ({
    User:
      app.staff.find((s: any) => s.id === e.actor)?.name ||
      e.actor ||
      "Portal / system",
    Action: e.action.replace(/ [0-9a-f-]{36}$/i, ""),
    Type: e.lead_id
      ? "Lead"
      : /staff/i.test(e.action)
        ? "Staff"
        : /package/i.test(e.action)
          ? "Product"
          : "Settings",
    Reference: e.lead_id || e.action.split(" ").at(-1),
    date: e.happened,
  }));
  const fields = ["User", "Action", "Type"];
  const visible = rows.filter(
    (r: any) =>
      fields.every((k) => !f[k] || r[k] === f[k]) &&
      r.Reference.toLowerCase().includes(
        (f.Reference || "").toLowerCase().replace(/^lti-/, ""),
      ) &&
      (!f.From || r.date.slice(0, 10) >= f.From) &&
      (!f.To || r.date.slice(0, 10) <= f.To),
  );
  return (
    <section>
      <h2>Audit Log</h2>
      <Controls
        data={Object.fromEntries(
          fields.map((k) => [k, rows.map((r: any) => r[k])]),
        )}
        filters={f}
        set={set}
      />
      <div className="fields">
        {["Reference", "From", "To"].map((k) => (
          <label key={k}>
            {k}
            <input
              type={k === "Reference" ? "search" : "date"}
              value={f[k] || ""}
              onChange={(e) => set({ ...f, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <button onClick={() => set({})}>
        Clear Filters · {visible.length} results
      </button>
      {visible.map((r: any, i: number) => (
        <article key={i}>
          {r.Action} · {r.Type} · {r.Reference}
          <p>
            {r.User} · {new Date(r.date).toLocaleString()}
          </p>
        </article>
      ))}
    </section>
  );
}
export function Setup({ app, go, run, children }: any) {
  const admin = ["admin", "superadmin"].includes(app.me.role),
    c = app.settings.experience || {};
  return (
    <section className="setup">
      {admin && (
        <>
          <h2>Company Setup</h2>
          <Brand />
          <p>{app.settings.company}</p>
          {children}
          <div className="tabs">
            <button onClick={() => go("Journey Experience")}>
              Journey Experience
            </button>
            <button onClick={() => go("Journey Experience")}>
              Document requirements
            </button>
          </div>
          <details>
            <summary>Communication & document templates</summary>
            {Object.entries(communications).map(([k, v]) => (
              <p key={k}>
                <b>{k}</b> · {v}
              </p>
            ))}
            <h3>Welcome pack</h3>
            {mandatory.join(" · ")}
          </details>
          <h2>User Management</h2>
          <div className="tabs">
            <button onClick={() => go("Team")}>
              Teams, managers, roles & permissions
            </button>
          </div>
          <details>
            <summary>Workflow & sales targets</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run({
                  op: "experience",
                  workflow: true,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                });
              }}
            >
              <label>
                Monthly signed sales target (R)
                <input
                  type="number"
                  min="0"
                  name="target"
                  defaultValue={c.target || 0}
                />
              </label>
              <label>
                Days without contact before overdue
                <input
                  name="days"
                  type="number"
                  min="1"
                  max="365"
                  required
                  defaultValue={c.days || 7}
                />
              </label>
              <button>Save workflow</button>
            </form>
          </details>
          <details>
            <summary>Integrations</summary>
            <p>
              Outlook, Google Calendar, Teams and Zoom are disconnected.
              Communications, payments and file storage are simulated.
            </p>
          </details>
        </>
      )}
      <h2>Workspace</h2>
      <div className="tabs">
        <button onClick={() => go("Packages")}>Products & memberships</button>
        <button onClick={() => go("Password")}>Security · My password</button>
        <button onClick={() => go("Notifications")}>Notifications</button>
        {(admin || app.me.role === "compliance") && (
          <button onClick={() => go("Activity")}>Audit Log</button>
        )}
      </div>
    </section>
  );
}
export function Reports({ app }: any) {
  return (
    <section>
      <h2>Performance by source and membership</h2>
      {["Source", "Membership", "Team", "Representative"].map((k) => {
        const groups = new Map<string, any[]>();
        for (const l of app.leads) {
          const name = facets(l, app)[k][0] || "Not specified";
          if (!groups.has(name)) groups.set(name, []);
          groups.get(name).push(l.data);
        }
        return (
          <div className="overflow-auto my-5" key={k}>
            <table>
              <thead>
                <tr>
                  {[
                    k,
                    "Leads",
                    "Signed",
                    "Conversion",
                    "Signed value",
                    "Outstanding balance",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from(groups).map(([name, rows]) => {
                  const signed = rows.filter((d) => d.contract?.signed);
                  return (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{rows.length}</td>
                      <td>{signed.length}</td>
                      <td>
                        {Math.round((signed.length * 100) / rows.length)}%
                      </td>
                      <td>
                        R{" "}
                        {signed
                          .reduce((n, d) => n + d.contract.package.price, 0)
                          .toLocaleString()}
                      </td>
                      <td>
                        R{" "}
                        {rows
                          .reduce(
                            (n, d) =>
                              n +
                              (d.contract?.state === "Draft"
                                ? 0
                                : d.balance || 0),
                            0,
                          )
                          .toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </section>
  );
}
