"use client";
import { useEffect, useRef, useState } from "react";
import { Brand } from "./brand";
import { Copy, JourneyLoader, OTP, useLine } from "./journey";
import {
  blocked,
  types,
  status,
  department,
  phrases,
  line,
  library,
  type Stage,
} from "../app/experience";
const when = (x: string) => new Date(x).toLocaleString();
const future = (days: number) =>
  new Date(Date.now() + 86400000 * days).toISOString().slice(0, 16);
const notice =
  "Fictional samples only · Authentication codes, storage, malware scanning and delivery are simulated. Files stay on this device.";
function Sample({ i, version }: any) {
  return (
    <div className="sample">
      <small>
        LTI · SYNTHETIC {version.sample} / V{version.version ?? i.count}
      </small>
      <h3>{i.label}</h3>
      <p>Sample customer · DEMO-0001</p>
      <p>
        {department(i.type) === "finance"
          ? "Example amount R1,200 · Funds unverified"
          : "Illustrative record · No legal effect"}
      </p>
      {version.date && when(version.date)}
    </div>
  );
}
export function CustomerCollect({ access, request }: any) {
  const [key, secret] = access.ticket.split("."),
    phrase = useLine();
  const [q, set] = useState<any>(),
    [code, inbox] = useState(""),
    [busy, wait] = useState<Stage>(),
    [error, warn] = useState(""),
    [done, finish] = useState(false),
    proof = useRef(""),
    started = useRef(false),
    [local, preview] = useState<any>({});
  useEffect(
    () => () => {
      if (local.url) URL.revokeObjectURL(local.url);
    },
    [local],
  );
  async function act(action: string, extra: any = {}) {
    if (busy) return;
    wait(
      action === "submit"
        ? "documents"
        : action === "upload"
          ? "upload"
          : "verify",
    );
    warn("");
    try {
      const r = await request(
        {
          op: "collectPortal",
          action,
          id: access.id,
          key,
          secret,
          proof: proof.current,
          ...extra,
        },
        "",
      );
      if (r.invalid) throw Error("Incorrect code. Try again.");
      if (r.code) inbox(r.code);
      if (r.proof) proof.current = r.proof;
      if (r.request) set(r.request);
      if (action === "submit") finish(true);
      if (action === "upload") preview({});
    } catch (e: any) {
      warn(e.message);
    } finally {
      wait(undefined);
    }
  }
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      act("open");
    }
  }, []);
  function choose(f: File, index: number) {
    if (!f) return;
    if (
      !["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(
        f.type,
      ) ||
      f.size > 5000000
    ) {
      warn("Choose a PDF, JPEG, PNG or WebP up to 5 MB.");
      return;
    }
    warn("");
    preview({
      index,
      url: URL.createObjectURL(f),
      sample: f.type === "application/pdf" ? "PDF" : "Image",
    });
  }
  return (
    <div className="collect customerDocs">
      <section>
        <Brand />
        <small>SECURE COLLECT · DEMONSTRATION</small>
        <h1>
          {done
            ? phrase("documents", true)
            : q
              ? phrase("request", true)
              : "Verify your private link"}
        </h1>
        <p>{notice}</p>
        {busy && <JourneyLoader stage={busy} />}
        {error && <p role="alert">{error}</p>}
        {done ? (
          <p>
            Your documents have been successfully submitted for review. We’ll
            let you know if anything else is required.
          </p>
        ) : !q ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act("verify", {
                code: new FormData(e.currentTarget).get("code"),
              });
            }}
          >
            {code && (
              <>
                <p>Private simulated inbox · {code} · valid for five minutes</p>
                <OTP />
                <button>Verify code</button>
              </>
            )}
            <button type="button" onClick={() => act("open")}>
              Request new code
            </button>
          </form>
        ) : (
          <>
            <p>{q.instructions}</p>
            <b>Due {when(q.deadline)}</b>
            <progress
              max={q.items.length}
              value={q.items.filter((i: any) => i.count).length}
            />
            {q.items.map((i: any, index: number) => (
              <article
                key={index}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  choose(e.dataTransfer.files[0], index);
                }}
              >
                <h3>
                  {i.label} · {i.required ? "Required" : "Optional"}
                </h3>
                <p>{i.state || "Requested"}</p>
                {i.count > 0 && <Sample i={i} version={i} />}
                {(!i.state ||
                  ["Rejected", "Resubmission required", "Uploaded"].includes(
                    i.state,
                  )) && (
                  <>
                    <label>
                      Drop or choose a fictional file for local preview
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={(e) => choose(e.target.files?.[0], index)}
                      />
                    </label>
                    <label>
                      Camera
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => choose(e.target.files?.[0], index)}
                      />
                    </label>
                    {local.index === index ? (
                      <>
                        {local.sample === "PDF" ? (
                          <iframe
                            title="Local PDF"

                            src={local.url}
                          />
                        ) : (
                          <img alt="Local sample" src={local.url} />
                        )}
                        <button
                          onClick={() =>
                            act("upload", { index, sample: local.sample })
                          }
                        >
                          Use synthetic {local.sample} instead of file contents
                        </button>
                      </>
                    ) : (
                      ["PDF", "Image"].map((sample) => (
                        <button
                          key={sample}
                          onClick={() => act("upload", { index, sample })}
                        >
                          {i.count ? "Replace with" : "Upload"} sample {sample}
                        </button>
                      ))
                    )}
                  </>
                )}
              </article>
            ))}
            {!q.final && (
              <button onClick={() => act("submit")}>Submit for review</button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
function Comm({ url, replace = false }: any) {
  const phrase = useLine();
  return (
    <article>
      <Brand />
      <small>EMAIL PREVIEW · SIMULATED</small>
      <h3>{phrase("request")}</h3>
      <p>
        {replace
          ? "A replacement has been requested."
          : "Your private checklist is ready."}{" "}
        Open Secure Collect to review the requirements.
      </p>
      <a href={url} target="_blank" rel="noreferrer">
        {url}
      </a>
      <hr />
      <small>SMS PREVIEW · SIMULATED</small>
      <p>
        LTI Secure Collect ·{" "}
        {replace ? "Replacement requested" : "Review your request"} · {url}
      </p>
    </article>
  );
}
function Create({ rows, send, policy, staff, profile }: any) {
  const teamOf = (r: any) =>
    staff.find((s: any) => s.id === r.owner_id)?.team || "Assigned";
  const [rep, assign] = useState(profile?.owner_id || ""),
    [team, group] = useState(profile ? teamOf(profile) : ""),
    [id, pick] = useState(profile?.id || "");
  const available = rows.filter((l: any) => !team || teamOf(l) === team);
  const options = available.filter((l: any) => !rep || l.owner_id === rep);
  const row = options.find((r: any) => r.id === id);
  if (!rows.length) return <p>No open customers available.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (!row) return;
        send(row, "create", {
          delivery: f.get("delivery"),
          remind: f.has("remind"),
          items: types
            .filter((t) => f.has(t))
            .map((type) => ({
              type,
              label: f.get("custom"),
              required: f.has("req" + type),
              reviewer: f.get("rev" + type),
            })),
          instructions: f.get("instructions"),
          deadline: new Date(String(f.get("deadline")) + "Z").toISOString(),
          expires: new Date(String(f.get("expires")) + "Z").toISOString(),
        });
      }}
    >
      <label>
        Sales team
        <select
          disabled={!!profile}
          value={team}
          onChange={(e) => {
            group(e.target.value);
            assign("");
            pick("");
          }}
        >
          <option value="">All authorised teams</option>
          {Array.from(new Set<string>(rows.map(teamOf))).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Sales representative
        <select
          disabled={!!profile}
          value={rep}
          onChange={(e) => {
            assign(e.target.value);
            pick("");
          }}
        >
          <option value="">All representatives</option>
          {Array.from(
            new Set<string>(available.map((r: any) => r.owner_id)),
          ).map((v) => (
            <option key={v} value={v}>
              {staff.find((s: any) => s.id === v)?.name || "Assigned"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Customer
        <select
          required
          disabled={!!profile}
          value={id}
          onChange={(e) => {
            const l = rows.find((x: any) => x.id === e.target.value);
            pick(e.target.value);
            if (l) {
              assign(l.owner_id);
              group(teamOf(l));
            }
          }}
        >
          <option value="">Choose customer first or filter above</option>
          {options.map((r: any) => (
            <option key={r.id} value={r.id}>
              {r.data.name} · {r.id.slice(0, 8)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Delivery method
        <select name="delivery">
          <option>Email</option>
          <option>SMS</option>
          <option>Email + SMS</option>
        </select>
      </label>
      <label>
        <input type="checkbox" name="remind" />
        Automatic reminder · simulated one day before deadline
      </label>
      {types
        .filter((t) => !policy.disabled?.includes(t))
        .map((t) => {
          const role = department(t);
          return (
            <div key={t} className="docrow">
              <label>
                <input type="checkbox" name={t} /> {t}
              </label>
              <label>
                <input type="checkbox" name={"req" + t} /> Required
              </label>
              <select
                key={id}
                disabled={!row}
                aria-label={t + " reviewer"}
                name={"rev" + t}
              >
                {row?.[role + "_id"] && !policy.restricted?.includes(role) && (
                  <option value={role}>Assigned {role}</option>
                )}
                <option value="admin">Administration</option>
              </select>
            </div>
          );
        })}
      <label>
        Custom requirement
        <input name="custom" />
      </label>
      <label>
        Customer instructions
        <textarea name="instructions" />
      </label>
      <label>
        Deadline (UTC)
        <input
          type="datetime-local"
          required
          name="deadline"
          defaultValue={future(3)}
        />
      </label>
      <label>
        Link expiry (UTC)
        <input
          type="datetime-local"
          name="expires"
          required
          defaultValue={future(7)}
        />
      </label>
      <button>Generate private link</button>
    </form>
  );
}
export function Documents({ app, run, open, profile }: any) {
  const { me, staff, settings } = app,
    rows = profile ? [profile] : app.leads,
    policy = settings.experience || {},
    admin = ["superadmin", "admin"].includes(me.role),
    sales = admin || ["rep", "manager"].includes(me.role);
  const [view, change] = useState("Overview"),
    [metric, drill] = useState("");
  const [creating, toggle] = useState(false),
    [filters, filter] = useState<any>({}),
    [result, show] = useState<any>({});
  async function send(r: any, action: string, extra: any = {}) {
    const x = await run({
      op: "collect",
      id: r.id,
      revision: r.revision,
      action,
      ...extra,
    });
    if (x?.ok) {
      toggle(false);
      change("All Documents");
      show({ ...x, key: extra.key, index: extra.index, action, lead: r.id });
    }
  }
  const all = rows.flatMap((r: any) =>
    (r.data.documents || []).map((q: any) => {
      const rep = staff.find((s: any) => s.id === r.owner_id);
      return {
        q,
        r,
        Representative: rep?.name || r.owner_id.slice(0, 8),
        Team: rep?.team || "Restricted",
        Status: status(q),
        Customer: r.data.name,
        "Request date": q.created.slice(0, 10),
        "Submission deadline": q.deadline.slice(0, 10),
      };
    }),
  );
  const choices: any = {
    Customer: [],
    "Request date": [],
    "Submission deadline": [],
    "Document status": [],
    Representative: [],
    Team: [],
    Type: [],
    Reviewer: [],
    Status: [],
  };
  const values = (a: any, k: string) =>
    k === "Document status"
      ? a.q.items.map((i: any) => i.state || "Requested")
      : k === "Type" || k === "Reviewer"
        ? a.q.items.map((i: any) => (k === "Type" ? i.label : i.reviewer))
        : [a[k]];
  const base = all.filter(
    (a: any) =>
      (!filters.from || a["Request date"] >= filters.from) &&
      (!filters.to || a["Request date"] <= filters.to) &&
      Object.keys(choices).every(
        (k) => !filters[k] || values(a, k).includes(filters[k]),
      ),
  );
  function test(a: any, k: string) {
    const has = (...states: string[]) =>
      a.q.items.some((i: any) => states.includes(i.state));
    switch (k) {
      case "Outstanding requests":
        return (
          !["Approved", "Revoked", "Expired"].includes(a.Status) && !a.q.final
        );
      case "Awaiting review":
        return !a.q.revoked && has("Submitted", "Under review");
      case "Replacements":
        return has("Resubmission required");
      case "Expired":
        return a.Status === "Expired";
      case "Sales delayed":
        return blocked(a.q);
      case "Avg. collection":
        return !!a.q.first;
      default:
        return !k || has(k);
    }
  }
  const group = (
    {
      "By Document Type": "Type",
      "By Sales Representative": "Representative",
      "By Customer": "Customer",
    } as any
  )[view];
  const list = base.filter(
    (a: any) =>
      test(a, metric) &&
      test(
        a,
        (
          {
            Outstanding: "Outstanding requests",
            "Awaiting Review": "Awaiting review",
            Approved: "Approved",
            "Resubmission Required": "Replacements",
          } as any
        )[view],
      ),
  );
  const items = base.flatMap((x: any) => x.q.items),
    times = base.filter((x: any) => x.q.first),
    count = (v: string) => items.filter((i: any) => i.state === v).length;
  const stats = {
    "Outstanding requests": base.filter(
      (x: any) =>
        !["Approved", "Revoked", "Expired"].includes(x.Status) && !x.q.final,
    ).length,
    "Awaiting review": base.filter((a: any) => test(a, "Awaiting review"))
      .length,
    Approved: count("Approved"),
    Rejected: count("Rejected"),
    Replacements: count("Resubmission required"),
    Expired: base.filter((x: any) => x.Status === "Expired").length,
    "Sales delayed": new Set(
      base.filter((a: any) => blocked(a.q)).map((a: any) => a.r.id),
    ).size,
    "Avg. collection": times.length
      ? (
          times.reduce(
            (s: number, a: any) =>
              s + Date.parse(a.q.first) - Date.parse(a.q.created),
            0,
          ) /
          times.length /
          3600000
        ).toFixed(2) + " h"
      : "—",
  };
  return (
    <section className="collect">
      <small>LTI SECURE COLLECT</small>
      <h2>{profile ? "Documents" : "Collection overview"}</h2>
      <p>{notice}</p>
      {!profile && (
        <>
          <div className="tabs">
            {[
              "Overview",
              ...(sales ? ["Request Documents"] : []),
              "Outstanding",
              "Awaiting Review",
              "Approved",
              "Resubmission Required",
              "All Documents",
            ].map((t) => (
              <button
                key={t}
                aria-pressed={creating ? t === "Request Documents" : view === t}
                onClick={() => {
                  toggle(t === "Request Documents");
                  change(t);
                  drill("");
                  filter({});
                }}
              >
                {t}
              </button>
            ))}
          </div>
          {!creating && (
            <>
              <div className="docstats">
                {Object.entries(stats).map(([k, v]) => (
                  <button
                    key={k}
                    aria-pressed={metric === k}
                    onClick={() => {
                      change("All Documents");
                      drill(metric === k ? "" : k);
                    }}
                  >
                    <strong>{v}</strong>
                    {k}
                  </button>
                ))}
              </div>
              <div className="tabs">
                {[
                  "By Document Type",
                  "By Sales Representative",
                  "By Customer",
                ].map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === view}
                    onClick={() => {
                      change(v);
                      drill("");
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {group && (
                <div>
                  {Array.from(
                    new Set<string>(base.flatMap((a: any) => values(a, group))),
                  ).map((v) => (
                    <button
                      key={v}
                      onClick={() => {
                        filter({ ...filters, [group]: v });
                        change("All Documents");
                      }}
                    >
                      {v} ·{" "}
                      {
                        base.filter((a: any) => values(a, group).includes(v))
                          .length
                      }
                    </button>
                  ))}
                </div>
              )}
              <div className="docrow">
                {["from", "to"].map((k) => (
                  <label key={k}>
                    Requested {k}
                    <input
                      type="date"
                      value={filters[k] || ""}
                      onChange={(e) =>
                        filter({ ...filters, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
                {Object.keys(choices).map((k) => (
                  <select
                    key={k}
                    aria-label={k}
                    value={filters[k] || ""}
                    onChange={(e) =>
                      filter({ ...filters, [k]: e.target.value })
                    }
                  >
                    <option value="">{k} · All</option>
                    {Array.from(
                      new Set<string>(all.flatMap((a: any) => values(a, k))),
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ))}
              </div>
            </>
          )}
        </>
      )}
      {!profile && !creating && (
        <button
          onClick={() => {
            filter({});
            drill("");
            change("All Documents");
          }}
        >
          Clear Filters
        </button>
      )}
      {profile && sales && !profile?.data.closed && (
        <button onClick={() => toggle(!creating)}>
          {creating ? "Close form" : "Request Documents"}
        </button>
      )}
      {creating && (
        <Create
          rows={rows.filter((r: any) => !r.data.closed)}
          {...{ send, policy, staff, profile }}
        />
      )}
      {result.link && (
        <Comm
          url={result.link}
          replace={["Rejected", "Resubmission required"].includes(
            result.action,
          )}
        />
      )}
      {!creating && !list.length && <p>No matching requests.</p>}
      {!creating &&
        list.map(({ q, r, Status, Representative, Team }: any) => (
          <article id={"hit-" + q.key} key={q.key}>
            <small>
              {q.key.slice(0, 8)} · {Status}
            </small>
            <h3>{r.data.name}</h3>
            <p>
              LTI-{r.id.slice(0, 8).toUpperCase()} · {Representative} · {Team}
            </p>
            <p>
              Requested {when(q.created)} · {q.delivery || "Email"} · Simulated
            </p>
            {q.remind &&
              q.sent &&
              !q.revoked &&
              !q.final &&
              Status !== "Expired" && (
                <p>
                  {Date.now() >= Date.parse(q.deadline) - 86400000
                    ? "Reminder issued · simulated"
                    : "Reminder scheduled for " +
                      when(
                        new Date(
                          Date.parse(q.deadline) - 86400000,
                        ).toISOString(),
                      )}
                </p>
              )}
            <p>
              {q.events[0].event} · {when(q.events[0].date)}
            </p>
            <p>
              Due {when(q.deadline)} · Expires {when(q.expires)}
            </p>
            {blocked(q) && (
              <b>Mandatory documents outstanding · Sale on hold</b>
            )}
            {!q.revoked &&
              Status !== "Approved" &&
              Date.parse(q.expires) - Date.now() < 86400000 * 2 &&
              Status !== "Expired" && <p>Request approaching expiry</p>}
            <progress
              value={q.items.filter((i: any) => i.count).length}
              max={q.items.length}
            />
            {!profile && (
              <button onClick={() => open(r.id, true)}>Customer profile</button>
            )}
            {sales && Status !== "Approved" && (
              <>
                <button
                  onClick={() =>
                    send(r, "send", {
                      key: q.key,
                      expires: new Date(Date.now() + 604800000).toISOString(),
                    })
                  }
                >
                  {q.revoked ? "Reissue" : q.sent ? "Resend" : "Simulate send"}
                  {Status === "Expired" ? " · Renew 7 days" : ""}
                  {q.sent ? " · new link" : ""}
                </button>
                {!q.revoked && (
                  <button onClick={() => send(r, "revoke", { key: q.key })}>
                    Revoke
                  </button>
                )}
              </>
            )}
            <p>{q.instructions}</p>
            {q.items.map((i: any, index: number) => {
              if (
                !profile &&
                ((filters.Type && i.label !== filters.Type) ||
                  (filters.Reviewer && i.reviewer !== filters.Reviewer) ||
                  (filters["Document status"] &&
                    (i.state || "Requested") !== filters["Document status"]) ||
                  (view === "Approved" && i.state !== "Approved") ||
                  (view === "Resubmission Required" &&
                    i.state !== "Resubmission required") ||
                  (view === "Awaiting Review" &&
                    !["Submitted", "Under review"].includes(i.state)))
              )
                return null;
              const current =
                result.key === q.key && result.index === index && result.files;
              return (
                <div className="docitem" key={index}>
                  <b>
                    {i.label} · {i.required ? "Required" : "Optional"}
                  </b>
                  <p>
                    {staff.find((s: any) => s.id === r[i.reviewer + "_id"])
                      ?.name || i.reviewer}{" "}
                    · {i.state || "Requested"} · v{i.count}
                    {i.submitted || (i.count && q.final)
                      ? " · Submitted " + when(i.submitted || q.final)
                      : ""}
                    {i.reviewed
                      ? " · Reviewed " + when(i.reviewed) + " by " + i.by
                      : ""}
                  </p>
                  {(admin ||
                    (me.role === i.reviewer &&
                      !policy.restricted?.includes(me.role))) &&
                    i.count > 0 &&
                    i.state !== "Uploaded" && (
                      <>
                        <button
                          onClick={() =>
                            send(r, "inspect", { key: q.key, index })
                          }
                        >
                          Review versions
                        </button>
                        {current && (
                          <>
                            {result.files.map((version: any) => (
                              <Sample
                                key={version.version}
                                {...{ version, i }}
                              />
                            ))}
                            {result.notes.map((n: any) => (
                              <p key={n.date}>
                                {n.user} · {when(n.date)} · v{n.version} ·{" "}
                                {n.action} · {n.note}
                              </p>
                            ))}
                            {!q.revoked && i.state !== "Approved" && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  send(
                                    r,
                                    (e.nativeEvent as SubmitEvent).submitter
                                      .textContent,
                                    {
                                      index,
                                      key: q.key,
                                      note: new FormData(e.currentTarget).get(
                                        "note",
                                      ),
                                    },
                                  );
                                }}
                              >
                                <textarea
                                  aria-label="Internal review notes"
                                  placeholder="Internal review notes"
                                  name="note"
                                />
                                {(i.state === "Rejected"
                                  ? ["Resubmission required"]
                                  : [
                                      "Under review",
                                      "Approved",
                                      "Rejected",
                                      "Resubmission required",
                                    ]
                                ).map((a) => (
                                  <button key={a}>{a}</button>
                                ))}
                              </form>
                            )}
                          </>
                        )}
                      </>
                    )}
                </div>
              );
            })}
            <details>
              <summary>Submission & audit history</summary>
              {q.events.map((e: any, n: number) => (
                <p key={n}>
                  {when(e.date)} · {e.user} · {e.event}
                </p>
              ))}
            </details>
          </article>
        ))}
    </section>
  );
}
export function Experience({ app, run }: any) {
  const config = app.settings.experience || {},
    copy = config.copy || {};
  const [group, filter] = useState(""),
    [interaction, choose] = useState(""),
    [preview, set] = useState<any>();
  return (
    <section className="collect">
      <small>ADMINISTRATOR SETTINGS</small>
      <h2>Journey Experience</h2>
      <details>
        <summary>Document policies & permissions</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run({
              op: "experience",
              policy: true,
              disabled: types.filter((t) => !f.has(t)),
              restricted: ["finance", "compliance"].filter((t) => !f.has(t)),
            });
          }}
        >
          <b>Allow new requests for</b>
          {types.map((t) => (
            <label key={t}>
              <input
                name={t}
                type="checkbox"
                defaultChecked={!config.disabled?.includes(t)}
              />{" "}
              {t}
            </label>
          ))}
          <b>Permit assigned reviewers</b>
          {["finance", "compliance"].map((t) => (
            <label key={t}>
              <input
                name={t}
                type="checkbox"
                defaultChecked={!config.restricted?.includes(t)}
              />{" "}
              {t}
            </label>
          ))}
          <button>Save permissions</button>
        </form>
      </details>
      <select
        aria-label="Journey stage"
        onChange={(e) => filter(e.target.value)}
      >
        <option value="">All stages</option>
        {[
          "Welcome",
          "Documents",
          "Membership",
          "Final checks",
          "Onboarding",
        ].map((n, i) => (
          <option key={n} value={i + 1}>
            {n}
          </option>
        ))}
      </select>
      <select aria-label="Interaction" onChange={(e) => choose(e.target.value)}>
        <option value="">All interactions</option>
        {Object.keys(phrases).map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      <button onClick={() => run({ op: "experience", restore: true })}>
        Restore default messaging
      </button>
      {(Object.keys(phrases) as Stage[])
        .filter(
          (k) =>
            (!group || Number(group) === phrases[k][3]) &&
            (!interaction || interaction === k),
        )
        .map((k) => (
          <form
            key={k + JSON.stringify(copy)}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                draft = { ...copy };
              for (const t of [k, k + "Done"])
                draft[t] = f.has("enable" + t) ? String(f.get(t)).trim() : "";
              const a = (e.nativeEvent as SubmitEvent).submitter.textContent;
              if (a === "Save")
                run({ op: "experience", stage: k, copy: draft });
              else
                set({
                  stage: k,
                  copy: draft,
                  success: a === "Preview confirmation",
                });
            }}
          >
            <small>
              STAGE {phrases[k][3]} · {k}
            </small>
            <p>{phrases[k][1]}</p>
            {[k, k + "Done"].map((t, j) => (
              <label key={t}>
                <input
                  type="checkbox"
                  name={"enable" + t}
                  defaultChecked={!!line(copy, k, !!j)}
                />{" "}
                {j ? "Confirmation" : "Loading"}
                <input
                  name={t}
                  maxLength={180}
                  defaultValue={line(copy, k, !!j) || line({}, k, !!j)}
                />
              </label>
            ))}
            <button>Save</button>
            <button>Preview loader</button>
            <button>Preview confirmation</button>
          </form>
        ))}
      <details>
        <summary>Future bookings · Disconnected</summary>
        {library[5].map((t) => (
          <p key={t}>{t}</p>
        ))}
      </details>
      {preview && (
        <Copy.Provider value={preview.copy}>
          <JourneyLoader stage={preview.stage} success={preview.success} />
          <button
            style={{ position: "fixed", top: 20, right: 20, zIndex: 110 }}
            onClick={() => set(null)}
          >
            Close preview
          </button>
        </Copy.Provider>
      )}
    </section>
  );
}
