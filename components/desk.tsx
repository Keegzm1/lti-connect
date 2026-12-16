"use client";
import { useLine } from "./journey";
import { Brand } from "./brand";
import { useState } from "react";
import { Button as B } from "./ui/button";
import { Agreement } from "./portal";
import {
  mark,
  communications,
  mandatory,
  packChoices,
  packText,
  remaining,
} from "../app/journey";
export function Desk({ d, sales, send }: any) {
  const phrase = useLine();
  const [method, setMethod] = useState("Card link"),
    [selected, pick] = useState<string[]>(d.pack || mandatory),
    [preview, show] = useState(false),
    [type, choose] = useState(Object.keys(communications)[0]);
  const c = d.contract;
  const action = (
    label: string,
    op: string,
    extra: any = {},
    primary = false,
  ) => (
    <B
      variant={primary ? "default" : "outline"}
      onClick={() => send({ op, ...extra })}
    >
      {label}
    </B>
  );
  return (
    <>
      <section>
        <h2>Agreement</h2>
        {d.correction && (
          <p role="alert">Correction requested · {d.correction.reason}</p>
        )}
        {c ? (
          <>
            {sales &&
              d.correction &&
              !c.signed &&
              (d.history.length > 0 || d.mandate === "Approved") && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send({
                      op: "Replace",
                      address: new FormData(e.currentTarget).get("address"),
                    });
                  }}
                >
                  <p>
                    Payment activity is recorded. Only an address correction can
                    be reissued here. Escalate other changes for review.
                  </p>
                  <label>
                    Corrected address
                    <input name="address" required defaultValue={c.address} />
                  </label>
                  <B>Prepare corrected copy</B>
                </form>
              )}
            <Agreement c={c} />
            <div className="actions">
              {action("Download PDF", "pdf")}
              {c.signed && action("Signature certificate", "certificate")}
              {sales && !c.signed && (
                <>
                  {c.state === "Draft" &&
                    action("Prepare for signing", "Prepare")}
                  {!d.correction &&
                    action(
                      c.state === "Awaiting signature"
                        ? "Secure Send again"
                        : "Secure Send",
                      "Resend",
                      {},
                      true,
                    )}
                  {!d.history.length && d.mandate !== "Approved" && (
                    <details>
                      <summary>Withdraw agreement</summary>
                      <p>
                        Invalidates outstanding links. Replace to correct the
                        record and prepare a new version.
                      </p>
                      {action("Cancel agreement", "Cancel")}
                      {action("Replace agreement", "Replace")}
                    </details>
                  )}
                </>
              )}
            </div>
          </>
        ) : sales && d.verified ? (
          <>
            <label>
              Payment method
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {["Card link", "DebiCheck", "Transfer"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <div className="actions">
              {action("Create draft", "Draft", { method })}
              {action("Prepare for signing", "Prepare", { method })}
              {action("Secure Send for signature", "Issue", { method }, true)}
            </div>
          </>
        ) : (
          <p>Pending verified contact and issue</p>
        )}
        {d.archives?.map((v: any, i: number) => (
          <details key={i}>
            <summary>
              Version {v.version || i + 1} · {mark(v)}
            </summary>
            <Agreement c={v} />
            {action("Download archived PDF", "pdf", { archive: i })}
          </details>
        ))}
      </section>
      {c?.signed && (
        <section>
          <h2>Welcome pack</h2>
          <p>
            {d.closed
              ? "Sale closed · " + new Date(d.closed).toLocaleString()
              : "Pending · " + remaining(d).join(" · ")}
          </p>
          {sales && (
            <>
              <B variant="ghost" onClick={() => pick(packChoices(d))}>
                Select All
              </B>
              {packChoices(d).map((x) => (
                <label className="py-2" key={x}>
                  <input
                    type="checkbox"
                    checked={selected.includes(x)}
                    disabled={mandatory.includes(x)}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [...selected, x]
                          : selected.filter((y) => y !== x),
                      )
                    }
                  />
                  {x}
                </label>
              ))}
              <div className="actions">
                <B variant="outline" onClick={() => show(!preview)}>
                  {preview ? "Hide preview" : "Preview Pack"}
                </B>
                {action(
                  "Generate Pack",
                  "Generate pack",
                  { items: selected },
                  true,
                )}
              </div>
              {preview &&
                selected.map((x) => (
                  <article key={x}>
                    <b>{x}</b>
                    {x === "Signed membership agreement" ? (
                      <Agreement c={c} />
                    ) : (
                      <p>{packText(d)[x]}</p>
                    )}
                  </article>
                ))}
            </>
          )}
          {d.pack && (
            <>
              <p>
                Generated {new Date(d.generated).toLocaleString()} ·{" "}
                {d.pack.length} documents
              </p>
              <div className="actions">
                {action("Download pack", "packPdf")}
                {sales && (
                  <B
                    disabled={
                      d.pack.length !== selected.length ||
                      selected.some((x) => !d.pack.includes(x))
                    }
                    onClick={() => send({ op: "Send pack" })}
                  >
                    Secure Send Pack
                  </B>
                )}
              </div>
            </>
          )}
          <details>
            <summary>View Delivery History</summary>
            {d.communications
              ?.filter((x: any) => x.type === "Welcome pack delivery")
              .map((x: any) => (
                <p key={x.date}>
                  {new Date(x.date).toLocaleString()} · {x.extra}
                </p>
              ))}
            {!d.packSent && <p>No deliveries yet.</p>}
          </details>
        </section>
      )}
      <section>
        <h2>Communications</h2>
        {sales && (
          <>
            <label>
              Preview a message
              <select value={type} onChange={(e) => choose(e.target.value)}>
                {Object.keys(communications).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <article className="letter">
              <Brand />
              <h3>{type}</h3>
              <p>Hello {d.name},</p>
              <p>
                {phrase(
                  type.includes("Meeting")
                    ? "invitation"
                    : type.includes("OTP")
                      ? "verify"
                      : type.includes("Payment")
                        ? "payment"
                        : type.includes("pack")
                          ? "pack"
                          : type.includes("Signature")
                            ? "submit"
                            : "membership",
                  type.includes("confirmation"),
                )}{" "}
                {communications[type]}
              </p>
              <p>
                {type.includes("OTP") ? "••••••" : c?.package.name} ·
                Demonstration
              </p>
            </article>
            <p>
              Preview only. Use the corresponding workflow for simulated
              delivery. Private codes appear only in the customer portal.
            </p>
          </>
        )}
        <h3>Communication history</h3>
        {d.communications?.map((x: any) => (
          <p key={x.date + x.type}>
            {new Date(x.date).toLocaleString()} · {x.type} {x.extra}
          </p>
        ))}
      </section>
    </>
  );
}
