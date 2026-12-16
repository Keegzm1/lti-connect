"use client";
import { Brand } from "./brand";
import { useEffect, useRef, useState } from "react";
import {
  ShieldCheck,
  Check,
  ArrowRight,
  FileText,
  Compass,
} from "lucide-react";
import { useLine, JourneyLoader, OTP, Signature, type Stage } from "./journey";
import { Button as B } from "./ui/button";
import { mark, recording } from "../app/journey";
const currency = (v: number) => "R " + v.toLocaleString("en-ZA");
const when = (v: string) =>
  new Date(v).toLocaleString("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
  });
export function Agreement({ c }: any) {
  return (
    <article className="document">
      <Brand />
      <div aria-hidden className="stamp">
        {mark(c)}
      </div>
      <small>
        {c.company} · {mark(c)}
      </small>
      <h2>{c.package.name}</h2>
      <b>{c.customer}</b>
      <p>
        {c.email} · {c.mobile}
      </p>
      <p>{c.address}</p>
      <p>
        Reference {c.reference} · {when(c.issued)}
      </p>
      <h3>
        {c.package.months} months · {currency(c.package.price)}
      </h3>
      <p>{c.package.description}</p>
      <p>{c.package.benefits}</p>
      <p>
        Deposit {currency(c.package.deposit)} · Monthly{" "}
        {currency(c.package.monthly)} · {c.methodOfPayment}
      </p>
      <b>Payment terms</b>
      <p>{c.package.terms}</p>
      <b>Conditions</b>
      <p>{c.package.conditions}</p>
      {c.signed && (
        <>
          <p>
            Signed by {c.signature} · {c.initials} · {when(c.signed)}
          </p>
          {!!c.ink?.length && (
            <svg viewBox="0 0 600 160" className="w-60 max-w-full">
              {c.ink.map((s: any, i: number) => (
                <polyline
                  key={i}
                  stroke="#134176"
                  fill="none"
                  points={s.map((p: any) => p.join(",")).join(" ")}
                />
              ))}
            </svg>
          )}
        </>
      )}
      <p>Demonstration agreement · No legal effect</p>
    </article>
  );
}
export function Portal({ access, request }: any) {
  const [data, set] = useState<any>({}),
    [stage, loading] = useState<Stage | null>("welcome"),
    [error, report] = useState(""),
    [screen, go] = useState("home"),
    [number, code] = useState(""),
    [ready, success] = useState(false);
  const active = useRef(false),
    auth = useRef(access),
    retry = useRef(() => {}),
    started = useRef(false);
  const kind = auth.current.kind,
    c = data.contract,
    p = c?.package,
    pay = kind === "pay",
    bank = kind === "mandate";
  const step =
    kind === "meeting"
      ? 1
      : data.locked
        ? 1
        : pay || bank
          ? 3
          : c?.signed
            ? 5
            : screen === "review"
              ? 4
              : 2;
  const title =
    screen === "thanks"
      ? "Welcome to Leisure Travel International"
      : screen === "pack"
        ? "Your welcome pack"
        : screen === "review"
          ? "Your membership agreement"
          : screen === "correct"
            ? "Request a correction"
            : data.corrected
              ? "Request received"
              : kind === "meeting"
                ? "Your travel consultation"
                : data.result
                  ? "Simulation " + data.result.toLowerCase()
                  : pay || bank
                    ? data.done
                      ? bank
                        ? "Mandate approved"
                        : "Payment confirmed"
                      : bank
                        ? "Review your mandate"
                        : "Review your payment"
                    : data.locked
                      ? "Verify your details"
                      : "Your journey";
  const phrase = useLine();
  async function act(s: Stage, op: string, extra: any = {}, to?: string) {
    if (active.current) return;
    retry.current = () => act(s, op, extra, to);
    active.current = true;
    report("");
    loading(s);
    try {
      const r = op ? await request({ ...auth.current, ...extra, op }, "") : {};
      if (r.proof) {
        auth.current = { ...auth.current, proof: r.proof };
        code("");
        loading("contract");
        set(await request({ ...auth.current, op: "view" }, ""));
      } else if (r.code) code(r.code);
      else if (op && !["pdf", "certificate", "packPdf"].includes(op)) set(r);
      if (r.receipt) {
        auth.current = { kind: "receipt", id: access.id, ticket: r.receipt };
        history.replaceState(
          null,
          "",
          "/#receipt/" + access.id + "/" + r.receipt,
        );
      }
      if (to) {
        go(to);
        window.scrollTo(0, 0);
      }
      if (r.closed && r.done && op === "accept") {
        success(true);
        loading("complete");
        if (data.demo)
          await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    } catch (e: any) {
      report(e.message);
      window.scrollTo(0, 0);
    } finally {
      success(false);
      active.current = false;
      loading(null);
    }
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    act(
      kind === "meeting"
        ? "meeting"
        : pay || bank
          ? "payment"
          : kind === "pack"
            ? "pack"
            : "welcome",
      "view",
      {},
      kind === "pack" ? "pack" : "home",
    );
  }, []);
  const link = (name: string, s: Stage, to: string) => (
    <B variant="outline" onClick={() => act(s, "", {}, to)}>
      {name}
    </B>
  );
  const download = (name: string, op = "pdf") => (
    <B
      variant="outline"
      onClick={() => act(op === "packPdf" ? "pack" : "contract", op)}
    >
      <FileText size={16} />
      {name}
    </B>
  );
  if (error && !data.locked && !c && !data.when)
    return (
      <JourneyLoader
        stage="welcome"
        error={error}
        retry={() => retry.current()}
      />
    );
  return (
    <div className="voyage">
      {stage && <JourneyLoader stage={stage} success={ready} />}
      <div className="sky">
        <nav>
          <strong>
            <Brand />
          </strong>
          <span>
            <ShieldCheck size={17} /> Secure demo
          </span>
        </nav>
        <div className="horizon">
          <small>LEISURE TRAVEL INTERNATIONAL</small>
          <h1>{title}</h1>
          <p>
            {screen === "thanks"
              ? phrase("submit", true)
              : kind === "pack" && data.pack
                ? phrase("pack", true)
                : data.closed
                  ? phrase("complete", true)
                  : data.done && pay
                    ? phrase("confirm", true)
                    : kind === "pack" && !error && !stage
                      ? phrase("pack", true)
                      : "Private customer space · Demonstration only"}
          </p>
        </div>
        <svg viewBox="0 0 660 240" aria-hidden="true">
          <circle cx="493" cy="81" r="62" fill="#ffddb0" />
          <path
            d="M0 202L220 135 289 166 380 104 411 130 488 92 540 120 610 68 660 113V240H0"
            fill="#75b5d3"
          />
          <path
            d="M0 204L260 147 390 189 574 121 660 140V240H0"
            fill="#306f9d"
          />
          <path d="M0 199Q330 170 660 203V240H0" fill="#123f6b" />
          <path
            stroke="#fff"
            strokeWidth="2"
            strokeDasharray="5 7"
            fill="none"
            d="M20 186Q160 15 375 58"
          />
          <path
            fill="white"
            d="M362 41l16 12 18 4q5 5-2 6l-17-2-19 10-5-2 12-11-11-4-4-9 6 1 3 5 8 1z"
          />
        </svg>
      </div>
      <div className="deck">
        <ol>
          {[
            "Welcome",
            "Verify",
            "Membership",
            "Payment",
            "Agreement",
            "Pack",
          ].map((l, i) => (
            <li key={l} aria-current={i === step ? "step" : undefined}>
              <span>{i + 1}</span>
              {l}
            </li>
          ))}
        </ol>
        {error && (
          <div role="alert" className="p-4 my-3 bg-rose-50 text-rose-900">
            {error}{" "}
            <B variant="ghost" onClick={() => retry.current()}>
              Retry
            </B>
          </div>
        )}
        {data.corrected ? (
          <section>
            Your consultant has received your correction request. This link is
            now closed.
          </section>
        ) : kind === "meeting" ? (
          <section>
            <h2>{data.customer}</h2>
            {data.when && (
              <p>
                {when(data.when)} · {data.duration} minutes · {data.platform}{" "}
                (simulated)
              </p>
            )}
            {data.joined ? (
              <>
                <p>
                  Connected to your simulated travel consultation. No microphone
                  or camera is active.
                </p>
                <B onClick={() => set({ ...data, joined: false })}>
                  Leave meeting
                </B>
              </>
            ) : (
              <B onClick={() => act("meeting", "join")}>Join meeting</B>
            )}
          </section>
        ) : data.locked ? (
          <section>
            <h2>Private agreement access</h2>
            <p>
              Use a separate signing code. Never give it to your consultant. The
              code expires in five minutes.
            </p>
            <B variant="outline" onClick={() => act("verify", "accessCode")}>
              {number ? "Resend" : "Send"} simulated signing code
            </B>
            {number && (
              <details>
                <summary>Demo inbox · Reveal private code</summary>
                <b>{number}</b>
              </details>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act("verify", "unlock", {
                  code: new FormData(e.currentTarget).get("code"),
                });
              }}
            >
              <OTP />
              <B>
                Verify &amp; continue <ArrowRight size={17} />
              </B>
            </form>
          </section>
        ) : (
          c && (
            <>
              <section>
                {pay || bank ? (
                  <>
                    <h2>
                      {p.name} · {c.customer}
                    </h2>
                    <p>Customer reference {c.reference}</p>
                    <p>Request {data.reference}</p>
                    <h3>
                      {bank
                        ? currency(p.monthly) + " monthly · DebiCheck"
                        : currency(data.amount) + " · Membership payment"}
                    </h3>
                    <p>
                      Status · {bank ? data.mandate : data.payment} / Balance{" "}
                      {currency(data.balance)}
                    </p>
                    <p>
                      No real funds, bank information or debit orders are
                      involved.
                    </p>
                    {data.result ? (
                      <p>Contact your consultant for a fresh link.</p>
                    ) : data.done ? (
                      <>
                        <Check className="tick" />
                        <p>
                          Simulation saved.{" "}
                          {data.pending.join(" · ") || "Onboarding complete."}
                        </p>
                      </>
                    ) : (
                      <div className="actions">
                        {bank &&
                        data.mandate !== "Awaiting bank authentication" ? (
                          <B onClick={() => act("payment", "bank")}>
                            Start bank authentication
                          </B>
                        ) : (
                          <B
                            onClick={() =>
                              act("confirm", "accept", { agree: true })
                            }
                          >
                            {bank
                              ? "Approve simulated mandate"
                              : "Confirm simulated payment"}
                          </B>
                        )}
                        <B
                          variant="outline"
                          onClick={() => act("confirm", "reject")}
                        >
                          {bank ? "Reject mandate" : "Simulate failure"}
                        </B>
                        <B
                          variant="ghost"
                          onClick={() =>
                            act("confirm", bank ? "expire" : "cancel")
                          }
                        >
                          {bank ? "Simulate expiry" : "Cancel payment"}
                        </B>
                      </div>
                    )}
                  </>
                ) : screen === "correct" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      act(
                        "contract",
                        "correction",
                        { reason: new FormData(e.currentTarget).get("reason") },
                        "home",
                      );
                    }}
                  >
                    <label>
                      What should we correct?
                      <input required name="reason" />
                    </label>
                    <p>
                      Submitting closes this signing link until the consultant
                      reviews your request.
                    </p>
                    <B>Send correction request</B>
                    {link("Back to agreement", "contract", "review")}
                  </form>
                ) : screen === "review" ? (
                  <>
                    <Agreement c={c} />
                    <div className="actions">
                      {download(
                        c.signed ? "Download ORIGINAL" : "Download FINAL COPY",
                      )}
                      {!c.signed &&
                        link("Request Correction", "contract", "correct")}
                    </div>
                    {!c.signed && (
                      <Signature
                        onSign={(x) => act("submit", "accept", x, "thanks")}
                      />
                    )}
                  </>
                ) : screen === "pack" ? (
                  <>
                    <h2>Your documents</h2>
                    {data.items?.map((l: string) => (
                      <details key={l}>
                        <summary>{l}</summary>
                        {l === "Signed membership agreement" ? (
                          <Agreement c={c} />
                        ) : (
                          <p>{data.contents[l]}</p>
                        )}
                        {l === "Meeting recording" && (
                          <B
                            onClick={() =>
                              speechSynthesis.speak(
                                new SpeechSynthesisUtterance(recording),
                              )
                            }
                          >
                            Play simulated recording
                          </B>
                        )}
                      </details>
                    ))}
                    <div className="actions">
                      {download("Download pack", "packPdf")}
                      {download("Signature certificate", "certificate")}
                    </div>
                  </>
                ) : (
                  <>
                    {screen === "thanks" && (
                      <>
                        <Check className="tick" />
                        <h2>
                          Your membership agreement has been successfully signed
                          and securely saved.
                        </h2>
                      </>
                    )}
                    <h2>
                      <Compass className="inline mr-2" />
                      {p.name}
                    </h2>
                    <b>{c.customer}</b>
                    <p>Agreement {c.reference}</p>
                    <p>
                      {p.description} · {p.months} months
                    </p>
                    <p>{p.benefits}</p>
                    <p>
                      {currency(p.price)} · {p.terms}
                    </p>
                    {c.signed && (
                      <p>Signed {when(c.signed)} · Demonstration only</p>
                    )}
                    <h3>
                      {data.payment} · Balance {currency(data.balance)}
                    </h3>
                    <p>
                      {data.closed
                        ? "Your membership onboarding is complete."
                        : "Next steps · " + data.pending.join(" · ")}
                    </p>
                    <div className="actions">
                      {link(
                        c.signed
                          ? "View Your Signed Agreement"
                          : "Review and sign",
                        "contract",
                        "review",
                      )}
                      {c.signed &&
                        link("Access Your Welcome Pack", "pack", "pack")}
                      {screen === "thanks" &&
                        link(
                          "Explore Your Membership",
                          "membership",
                          "membership",
                        )}
                    </div>
                  </>
                )}
              </section>
              {!pay &&
                !bank &&
                screen !== "home" &&
                link(
                  "Return to Your Journey",
                  data.closed ? "complete" : "membership",
                  "home",
                )}
            </>
          )
        )}
        <footer>
          Leisure Travel International · Fictional customer experience
          <br />
          No real payment or legally binding signature.
        </footer>
      </div>
    </div>
  );
}
