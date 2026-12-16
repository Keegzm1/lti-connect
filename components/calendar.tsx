"use client";
import { useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  Video,
  Plus,
  X,
  Clock3,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { Button as B } from "./ui/button";
import { JourneyLoader } from "./journey";
import { recording } from "../app/journey";
import {
  confirmations,
  end,
  Meeting,
  meetingTypes,
  normalizeMeeting,
  outcomes,
  overlaps,
  providers,
  start,
} from "../app/meetings";

type Person = {
  id: string;
  name: string;
  team: string;
  role: string;
  enabled: boolean;
};
type Slot = Meeting & {
  lead: string;
  owner: string;
  customer: string;
  verified: boolean;
  signed?: string;
  limited?: boolean;
};
type Props = {
  app: any;
  run: (body: any) => Promise<any>;
  open: (id: string, profile?: boolean) => void;
  initial?: string;
  profile?: string;
  dashboard?: boolean;
  visit?: () => void;
};
const views = ["Day", "Week", "Month", "Agenda"];
const dateKey = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const add = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const clock = (d: number) =>
  new Date(d).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
const dateLabel = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const local = (d: Date) => dateKey(d) + "T" + clock(+d);
const ref = (s: string) => s.slice(0, 8).toUpperCase();
const colours = ["#1461be", "#037a70", "#7949bf", "#b04a18", "#b13472"];
const readable = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const teamRoles = ["superadmin", "admin", "manager"];
function items(app: any): Slot[] {
  const out = app.leads.flatMap((l: any) =>
    l.data.consultations.map((m: Meeting, i: number) => ({
      ...normalizeMeeting(m, l.owner_id, l.id + "-" + i),
      lead: l.id,
      owner: l.owner_id,
      customer: l.data.name,
      verified: !!l.data.verified,
      signed: l.data.contract?.signed,
    })),
  );
  for (const x of app.calendar?.hosted || [])
    if (!out.some((m: Slot) => m.id === x.meeting.id))
      out.push({
        ...x.meeting,
        lead: x.id,
        owner: x.owner_id,
        customer: x.customer,
        verified: !!x.verified,
        limited: true,
      });
  return out.sort((a: Slot, b: Slot) => start(a) - start(b));
}
function Choice({
  label,
  value,
  values,
  change,
  all = true,
}: {
  label: string;
  value: string;
  values: (string | { id: string; name: string })[];
  change: (s: string) => void;
  all?: boolean;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {all && <option value="">All</option>}
        {values.map((x) =>
          typeof x === "string" ? (
            <option key={x}>{x}</option>
          ) : (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ),
        )}
      </select>
    </label>
  );
}
export function CalendarCentre({
  app,
  run,
  open,
  profile,
  initial,
  dashboard,
  visit,
}: Props) {
  const [view, mode] = useState("Week"),
    [anchor, move] = useState(() => new Date()),
    [now, tick] = useState(Date.now),
    [host, byHost] = useState(""),
    [team, byTeam] = useState(""),
    [status, byStatus] = useState(""),
    [type, byType] = useState(""),
    [current, panel] = useState(initial || ""),
    [editing, edit] = useState(false),
    [day, pick] = useState(""),
    [pending, busy] = useState(false),
    [notice, say] = useState(""),
    [room, join] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (current) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [current, editing]);
  const people: Person[] = app.calendar?.directory || app.staff;
  const find = (id: string) => people.find((p) => p.id === id);
  const reps = people
    .filter((p) => p.role === "rep" && p.enabled)
    .sort((a, b) => a.id.localeCompare(b.id));
  const colour = (id: string) =>
    colours[
      Math.max(
        0,
        reps.findIndex((r) => r.id === id),
      ) % colours.length
    ];
  const slots = items(app);
  const manager = teamRoles.includes(app.me.role),
    sales = manager || app.me.role === "rep";
  const mine = (m: Slot) => app.me.role !== "rep" || m.host === app.me.id;
  const assigned = slots.filter((m) =>
    profile ? m.lead === profile : mine(m),
  );
  const active = (m: Slot) => m.outcome === "Scheduled";
  const conflict = (m: Slot) => slots.some((other) => overlaps(m, other));
  const today = dateKey(new Date(now));
  const match = (m: Slot) =>
    (!host || m.host === host) &&
    (!team || find(m.host)?.team === team) &&
    (!status ||
      (status === "Confirmed"
        ? active(m) && m.confirmation === "Confirmed"
        : status === "Conflict"
          ? conflict(m)
          : m.outcome === status)) &&
    (!type || m.type === type);
  const filtered = assigned.filter(match);
  const showReps = reps.filter(
    (r) =>
      (manager || r.id === app.me.id) &&
      (!team || r.team === team) &&
      (!host || r.id === host),
  );
  function details(id: string, modify = false) {
    say("");
    join(false);
    edit(modify);
    panel(id);
  }
  const selected = slots.find((m) => m.id === current);
  const canManage = selected && sales && !selected.limited;
  const canEdit =
    canManage && ["Scheduled", "Follow up"].includes(selected!.outcome);
  const selectedLead = app.leads.find((x: any) => x.id === selected?.lead);
  function create(d: Date) {
    pick(dateKey(d) + "T09:00");
    details("new", true);
  }
  async function send(body: any) {
    if (pending) return;
    say("");
    busy(true);
    try {
      const result = await run(body);
      dialog.current?.scrollTo(0, 0);
      if (!result?.ok) {
        say(
          result?.error || "Could not save. Refresh the record and try again.",
        );
        return;
      }
      if (result.message?.startsWith("http")) say(result.message);
      else if (current === "new") {
        move(new Date(body.when));
        byHost("");
        byTeam("");
        byType("");
        byStatus("");
        details("");
      } else {
        if (body.when) move(new Date(body.when));
        edit(false);
        say("Meeting updated");
      }
    } finally {
      busy(false);
    }
  }
  const change = (fields: any) =>
    send({
      id: selected!.lead,
      revision: selectedLead.revision,
      op: "Consultation",
      meetingId: current,
      ...fields,
    });
  const invite = (op: string) =>
    send({
      id: selected!.lead,
      revision: selectedLead.revision,
      meetingId: current,
      when: selected?.when,
      op,
    });
  const summary = (m: Slot, dense = false) => (
    <button
      type="button"
      className={"slot " + (dense ? "tight" : "")}
      style={{ borderColor: colour(m.host) }}
      key={m.id}
      onClick={() => details(m.id)}
    >
      <strong>
        {clock(start(m))} {m.customer}
      </strong>
      <span>
        {find(m.host)?.name || "Assigned host"} · {m.duration} min
      </span>
      <span
        className={
          "meetingState " +
          (m.outcome === "Completed" ? "good" : active(m) ? "active" : "")
        }
      >
        {active(m) && m.confirmation === "Confirmed" ? "Confirmed" : m.outcome}
      </span>
      {conflict(m) && (
        <span className="collision">
          <AlertTriangle size={14} />
          Conflict
        </span>
      )}
      {m.owner !== m.host && (
        <small style={{ color: colour(m.owner) }}>
          Owner · {find(m.owner)?.name || "Restricted"}
        </small>
      )}
      {!dense && (
        <span>
          {m.type} · {m.platform}
        </span>
      )}
    </button>
  );
  const daily = (key: string) =>
    filtered.filter((m) => dateKey(new Date(m.when)) === key);
  const completed = filtered.filter((m) => m.outcome === "Completed");
  const converted = completed.filter(
    (m) => m.signed && Date.parse(m.signed) >= start(m),
  );
  const workload = (
    <div className="workload">
      {showReps.map((r) => {
        const all = slots.filter((m) => m.host === r.id && active(m));
        const occupied = all.some((m) => start(m) <= now && end(m) > now);
        return (
          <div className="worker" key={r.id}>
            <span style={{ background: colour(r.id) }} />
            {r.name}
            <small className={occupied ? "collision" : "good"}>
              {occupied ? "Busy" : "Available"}
            </small>
            <b>{all.filter((m) => end(m) > now).length} scheduled</b>
          </div>
        );
      })}
    </div>
  );
  if (dashboard)
    return (
      <section className="calendar">
        <div className="calbar">
          <h2>Meeting centre</h2>
          <B variant="outline" onClick={visit}>
            <CalendarDays size={16} />
            Open calendar
          </B>
        </div>
        <div className="meetStats">
          {Object.entries({
            "Meetings today": daily(today).length,
            Upcoming: filtered.filter((m) => active(m) && start(m) > now)
              .length,
            Confirmed: filtered.filter(
              (m) => active(m) && m.confirmation === "Confirmed",
            ).length,
            Completed: completed.length,
            Cancelled: filtered.filter((m) => m.outcome === "Cancelled").length,
            "No-shows": filtered.filter((m) => m.outcome === "No-show").length,
            "Meeting to sale": completed.length
              ? Math.round((converted.length * 100) / completed.length) + "%"
              : "—",
          }).map(([k, n]) => (
            <div key={k}>
              <strong>{n}</strong>
              {k}
            </div>
          ))}
        </div>
        <p>
          Conversion counts completed meetings followed by a signed agreement on
          the same lead. Availability is live. Workload counts current and
          future bookings.
        </p>
        {workload}
      </section>
    );
  const month = view === "Month",
    week = view === "Week",
    agenda = view === "Agenda";
  const first = month
    ? new Date(anchor.getFullYear(), anchor.getMonth(), 1)
    : anchor;
  const startDay =
    week || month ? add(first, -((first.getDay() + 6) % 7)) : first;
  const days = Array.from({ length: month ? 42 : week ? 7 : 1 }, (_, i) =>
    add(startDay, i),
  );
  const groups = agenda
    ? [...new Set(filtered.map((m) => dateKey(new Date(m.when))))].filter(
        (d) => d >= dateKey(anchor),
      )
    : days.map(dateKey);
  function shift(n: number) {
    move(
      month
        ? new Date(anchor.getFullYear(), anchor.getMonth() + n, 1)
        : add(anchor, n * (week || agenda ? 7 : 1)),
    );
  }
  const title = month
    ? first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : week
      ? dateLabel(days[0]) + " – " + dateLabel(days[6])
      : (agenda ? "From " : "") + dateLabel(anchor);
  const schedule = (
    <div className="calendar">
      {profile ? (
        <section>
          <div className="calbar">
            <h2>Consultations</h2>
            {sales && <B onClick={() => create(new Date())}>Create meeting</B>}
          </div>
          {assigned.length === 0 && <p>No meetings yet.</p>}
          {assigned.map((m) => (
            <div key={m.id} className="my-3">
              <b>{dateLabel(new Date(m.when))}</b>
              {summary(m)}
            </div>
          ))}
        </section>
      ) : (
        <section>
          <div className="calbar">
            <div className="switcher">
              {views.map((v) => (
                <button
                  key={v}
                  aria-pressed={v === view}
                  onClick={() => mode(v)}
                >
                  {v}
                </button>
              ))}
            </div>
            {sales && (
              <B onClick={() => create(anchor)}>
                <Plus size={17} />
                Create meeting
              </B>
            )}
          </div>
          <div className="calbar">
            <div className="flex gap-1 flex-wrap">
              <B
                aria-label="Previous"
                variant="outline"
                onClick={() => shift(-1)}
              >
                <ChevronLeft size={17} />
              </B>
              <B variant="outline" onClick={() => move(new Date())}>
                Today
              </B>
              <B aria-label="Next" variant="outline" onClick={() => shift(1)}>
                <ChevronRight size={17} />
              </B>
            </div>
            <h2>{title}</h2>
            <input
              type="date"
              aria-label="Go to date"
              value={dateKey(anchor)}
              onChange={(e) => {
                if (e.target.value) move(new Date(e.target.value + "T12:00"));
              }}
            />
          </div>
          <div className="calfilters">
            <Choice
              label="Team"
              value={team}
              change={(v) => {
                byTeam(v);
                byHost("");
              }}
              values={[...new Set(reps.map((p) => p.team))]}
            />
            <Choice
              label="Representative · host"
              value={host}
              change={byHost}
              values={reps.filter(
                (p) =>
                  (manager || p.id === app.me.id) && (!team || team === p.team),
              )}
            />
            <Choice
              label="Status"
              value={status}
              change={byStatus}
              values={[...outcomes, "Confirmed", "Conflict"]}
            />
            <Choice
              label="Meeting type"
              value={type}
              change={byType}
              values={meetingTypes}
            />
          </div>
          <p>
            {Intl.DateTimeFormat().resolvedOptions().timeZone} · Colours
            identify hosts. Times and availability use your local clock.
          </p>
          {workload}
          <div className={"dategrid " + view}>
            {groups.map((key) => {
              const d = new Date(key + "T12:00"),
                events = daily(key);
              return (
                <div
                  key={key}
                  className={
                    "daycell " +
                    (key === today ? "today " : "") +
                    (month && d.getMonth() !== anchor.getMonth() ? "muted" : "")
                  }
                >
                  <button
                    className="dayTitle"
                    onClick={() => {
                      move(d);
                      mode("Day");
                    }}
                  >
                    {d.toLocaleDateString("en-GB", {
                      day: "numeric",
                      weekday: "short",
                      month: agenda ? "short" : undefined,
                    })}
                  </button>
                  {events.map((m) => summary(m, week || month))}
                  {!events.length && !month && <p>No meetings</p>}
                  {sales && !month && (
                    <button className="addSlot" onClick={() => create(d)}>
                      + Schedule
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {!groups.length && (
            <p>
              No appointments from this date. Choose an earlier date or change
              the filters.
            </p>
          )}
          <p className="mt-4">
            Meeting platforms are simulated. Outlook, Microsoft 365, Google
            Calendar, Teams and Zoom are not connected.
          </p>
        </section>
      )}
      <dialog
        className="meetingDialog"
        ref={dialog}
        onCancel={() => details("")}
        aria-label="Meeting details"
      >
        <div className="calbar">
          <h2>
            {current === "new"
              ? "Create meeting"
              : editing
                ? "Edit meeting"
                : "Meeting details"}
          </h2>
          <B
            variant="ghost"
            aria-label="Close details"
            onClick={() => details("")}
          >
            <X size={20} />
          </B>
        </div>
        {notice && (
          <div className="calNotice" role="status">
            {notice.startsWith("https://") || notice.startsWith("http://") ? (
              <a target="_blank" rel="noreferrer" href={notice}>
                Open simulated customer link ↗
              </a>
            ) : (
              notice
            )}
          </div>
        )}
        {editing && current ? (
          <MeetingForm
            key={current}
            {...{
              app,
              profile,
              selected,
              day,
              manager,
              slots,
              reps,
              pending,
              send,
              host,
            }}
          />
        ) : (
          selected && (
            <>
              <h2>{selected.customer}</h2>
              <p>
                Meeting M-{ref(selected.id)} · Lead LTI-{ref(selected.lead)}
              </p>
              <div className="dateBand">
                <Clock3 size={18} />
                {readable(selected.when)} – {clock(end(selected))} ·{" "}
                {selected.duration} min
              </div>
              {conflict(selected) && (
                <p className="collision">
                  Host conflict · Reschedule or transfer this booking.
                </p>
              )}
              <dl>
                {Object.entries({
                  "Lead owner":
                    find(selected.owner)?.name || "Assigned representative",
                  "Meeting host": find(selected.host)?.name || "Assigned host",
                  "Sales manager":
                    people.find(
                      (p) =>
                        p.role === "manager" &&
                        p.enabled &&
                        p.team === find(selected.owner)?.team,
                    )?.name || "Unassigned",
                  Team: find(selected.owner)?.team || "Restricted",
                  Type: selected.type,
                  Platform: selected.platform + " · Simulated",
                  Status: selected.outcome,
                  "Customer confirmation": selected.confirmation,
                  "Contact check": selected.verified
                    ? "Verified"
                    : "Unverified",
                  "Recording consent": selected.consent
                    ? "Granted"
                    : "Not granted",
                  Notes: selected.limited
                    ? "Restricted"
                    : selected.notes || "—",
                  "Follow-up": selected.followup || "—",
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {!selected.limited && !profile && (
                <div className="actions">
                  <B
                    variant="outline"
                    onClick={() => {
                      details("");
                      open(selected.lead);
                    }}
                  >
                    Open lead
                  </B>
                  <B
                    variant="outline"
                    onClick={() => {
                      details("");
                      open(selected.lead, true);
                    }}
                  >
                    Open customer profile
                  </B>
                </div>
              )}
              {sales && active(selected) && (
                <div className="actions">
                  <B onClick={() => join(true)}>
                    <Video size={16} /> Join meeting
                  </B>
                  {canManage && (
                    <>
                      <B
                        disabled={pending}
                        variant="outline"
                        onClick={() => invite("Meeting invitation")}
                      >
                        Send invitation
                      </B>
                      <B
                        disabled={pending}
                        variant="outline"
                        onClick={() => invite("Meeting reminder")}
                      >
                        Send reminder
                      </B>
                    </>
                  )}
                </div>
              )}
              {room && <Room meeting={selected} leave={() => join(false)} />}
              {canEdit && (
                <div className="actions">
                  <B variant="outline" onClick={() => details(current, true)}>
                    Edit / reschedule
                  </B>
                  {manager && (
                    <B variant="outline" onClick={() => details(current, true)}>
                      Transfer meeting
                    </B>
                  )}
                  <B
                    disabled={pending}
                    variant="outline"
                    onClick={() => change({ outcome: "Completed" })}
                  >
                    <CheckCircle2 size={16} />
                    Mark completed
                  </B>
                  <B
                    disabled={pending}
                    variant="outline"
                    onClick={() => change({ outcome: "No-show" })}
                  >
                    Mark no-show
                  </B>
                  <B
                    disabled={pending}
                    variant="outline"
                    onClick={() => change({ outcome: "Cancelled" })}
                  >
                    Cancel meeting
                  </B>
                </div>
              )}
              {selected.limited && (
                <p>
                  Host access only. The owner or manager handles lead details
                  and schedule changes.
                </p>
              )}
              {selected.attached && selected.consent && (
                <>
                  <details>
                    <summary>View recording</summary>
                    <p>Simulated playback · no live microphone</p>
                    <B
                      onClick={() => {
                        if ("speechSynthesis" in window)
                          speechSynthesis.speak(
                            new SpeechSynthesisUtterance(recording),
                          );
                        else
                          say(
                            "Audio unavailable on this device. Use the transcription.",
                          );
                      }}
                    >
                      Play recording
                    </B>
                  </details>
                  <details>
                    <summary>View transcription</summary>
                    <p>{recording}</p>
                  </details>
                </>
              )}
              {!selected.limited && (
                <details>
                  <summary>View meeting summary</summary>
                  <p>{selected.summary || "No summary recorded."}</p>
                </details>
              )}
              {selected.changes?.map((c, i) => (
                <p key={i}>
                  {c.action} · {readable(c.at)}{" "}
                  {c.from && "from " + readable(c.from)}{" "}
                  {c.previousHost &&
                    "from " + (find(c.previousHost)?.name || "previous host")}
                </p>
              ))}
            </>
          )
        )}
      </dialog>
    </div>
  );
  return schedule;
}
function Room({ meeting, leave }: { meeting: Slot; leave: () => void }) {
  const [ready, set] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => set(true), 850);
    return () => clearTimeout(t);
  }, []);
  return ready ? (
    <article>
      <h3>{meeting.platform} · Simulation</h3>
      <p>
        Joined M-{ref(meeting.id)} with {meeting.customer}. No audio or camera
        is active.
      </p>
      <B onClick={leave}>Leave meeting</B>
    </article>
  ) : (
    <JourneyLoader stage="meeting" />
  );
}
function MeetingForm({
  app,
  profile,
  selected,
  day,
  manager,
  slots,
  reps,
  pending,
  send,
  host,
}: any) {
  const [lead, choose] = useState(
    selected?.lead || profile || app.leads[0]?.id || "",
  );
  const row = app.leads.find((l: any) => l.id === lead);
  const [time, when] = useState(
    selected ? local(new Date(selected.when)) : day,
  );
  const [duration, length] = useState(selected?.duration || 30);
  const [kind, type] = useState(selected?.type || meetingTypes[0]);
  const [platform, via] = useState(selected?.platform || providers[0]);
  const [status, set] = useState(selected?.outcome || "Scheduled");
  const [confirmation, confirm] = useState(selected?.confirmation || "Pending");
  const [person, assign] = useState(selected?.host || host || row?.owner_id);
  const [consent, allow] = useState(!!selected?.consent);
  if (!row) return <p>Create a lead before scheduling a meeting.</p>;
  const team = reps.find((p: Person) => p.id === row.owner_id)?.team;
  const options = reps.filter((p: Person) => p.team === team);
  const owner = options.some((p: Person) => p.id === person)
    ? person
    : row.owner_id;
  const conflict = slots.some((m: Slot) =>
    overlaps(m, {
      ...selected,
      id: selected?.id || "",
      host: owner,
      when: time,
      duration: Number(duration),
      outcome: status,
    }),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        send({
          op: "Consultation",
          id: lead,
          revision: row.revision,
          meetingId: selected?.id,
          create: !selected,
          when: new Date(time).toISOString(),
          duration: Number(duration),
          type: kind,
          platform,
          outcome: status,
          confirmation,
          host: owner,
          consent,
          attach: consent && fields.has("attach"),
          notes: fields.get("notes"),
          summary: fields.get("summary"),
          followup: fields.get("followup"),
        });
      }}
    >
      <label>
        Lead / customer
        <select
          disabled={!!profile || !!selected}
          value={lead}
          onChange={(e) => {
            choose(e.target.value);
            assign("");
          }}
        >
          {app.leads.map((l: any) => (
            <option key={l.id} value={l.id}>
              {l.data.name} · {ref(l.id)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date and time
        <input
          required
          type="datetime-local"
          value={time}
          onChange={(e) => when(e.target.value)}
        />
      </label>
      <div className="calpair">
        <label>
          Duration · minutes
          <input
            required
            type="number"
            min="5"
            max="480"
            value={duration}
            onChange={(e) => length(e.target.value)}
          />
        </label>
        {manager ? (
          <Choice
            label="Meeting host"
            value={owner}
            values={options}
            change={assign}
            all={false}
          />
        ) : (
          <p>Host · {reps.find((p: Person) => p.id === owner)?.name}</p>
        )}
      </div>
      {conflict && (
        <p className="collision" role="alert">
          Scheduling conflict · This host already has a meeting at that time.
        </p>
      )}
      <div className="calpair">
        <Choice
          label="Meeting type"
          value={kind}
          values={meetingTypes}
          change={type}
          all={false}
        />
        <Choice
          label="Platform · simulated"
          value={platform}
          values={providers}
          change={via}
          all={false}
        />
        <Choice
          label="Status"
          value={status}
          values={outcomes.slice(0, -1)}
          change={set}
          all={false}
        />
        <Choice
          label="Confirmation"
          value={confirmation}
          values={confirmations}
          change={confirm}
          all={false}
        />
      </div>
      <label>
        Meeting notes
        <textarea name="notes" defaultValue={selected?.notes} />
      </label>
      <label>
        Follow-up
        <input name="followup" defaultValue={selected?.followup} />
      </label>
      <label>
        Customer meeting summary
        <textarea name="summary" defaultValue={selected?.summary} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => allow(e.target.checked)}
        />
        Customer consents to recording and transcription
      </label>
      <label>
        <input
          type="checkbox"
          name="attach"
          disabled={!consent}
          defaultChecked={!!selected?.attached}
        />
        Attach simulated recording and transcript
      </label>
      <B disabled={pending || conflict}>
        {selected ? "Save meeting" : "Schedule meeting"}
      </B>
    </form>
  );
}
