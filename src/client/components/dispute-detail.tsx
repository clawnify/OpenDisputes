import { useEffect, useState } from "react";
import { embedded } from "@clawnify/app/client";
import { useParams } from "react-router-dom";
import {
  Check, CircleAlert, FileText, Package, Send, Sparkles, X,
} from "lucide-react";
import {
  api, daysLeft, money, CARRIER_LABEL, KIND_LABEL, REASON_LABEL, SOURCE_LABEL,
  type CarrierLookup, type Dispute, type EvidenceItem,
} from "../api";
import { Badge, Button, buttonClass, Card, Chip, Notice, PageHeader, Skeleton, Zone, type Tone } from "./ui";

const CARRIER_OUTCOME: Record<string, { tone: Tone; label: string }> = {
  delivered_with_pod: { tone: "success", label: "Delivered, signed" },
  delivered_no_pod: { tone: "neutral", label: "Delivered, unsigned" },
  not_delivered: { tone: "danger", label: "No delivery recorded" },
  unsupported: { tone: "warning", label: "Carrier has no API" },
  no_account: { tone: "warning", label: "Needs carrier account" },
  error: { tone: "warning", label: "Retrieval failed" },
};

export function DisputeDetail() {
  const { id = "" } = useParams();
  const [data, setData] = useState<{ dispute: Dispute; items: EvidenceItem[]; carrier: CarrierLookup[] } | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ tone: "ok" | "warn" | "err"; text: string } | null>(null);
  // New tabs are blocked inside the dashboard, so the dossier opens in the page.
  const [dossierOpen, setDossierOpen] = useState(false);

  async function load() {
    try {
      setData(await api.dispute(id));
    } catch (err) {
      setNote({ tone: "err", text: (err as Error).message });
    }
  }
  useEffect(() => { void load(); }, [id]);

  async function act(what: "prepare" | "stage" | "submit", override = false) {
    setBusy(what);
    setNote(null);
    try {
      if (what === "prepare") {
        const r = await api.prepare(id);
        setNote({
          tone: "ok",
          text: r.escalated
            ? `Re-scored. A carrier record was not reachable by API, so your agent is retrieving it from the portal.`
            : `Re-scored from ${r.carrier_lookups} carrier lookup${r.carrier_lookups === 1 ? "" : "s"}.`,
        });
      } else {
        const r = await api.submit(id, what === "submit", override);
        setNote({
          tone: r.verified ? "ok" : "warn",
          text: r.detail + (r.dropped.length ? ` ${r.dropped.length} item(s) could not be mapped.` : ""),
        });
      }
      await load();
    } catch (err) {
      setNote({ tone: "err", text: (err as Error).message });
    } finally {
      setBusy("");
    }
  }

  if (!data) {
    return (
      <div>
        <PageHeader title="Dispute" back={{ to: "/", label: "Disputes" }} />
        <div className="p-6">
          {note && <div className="mb-4"><Notice tone="danger">{note.text}</Notice></div>}
          <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
            {[0, 1].map((i) => (
              <Card key={i} className="space-y-3 p-5">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="w-64" />
                <Skeleton className="w-52" />
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const { dispute: d, items, carrier } = data;
  const due = daysLeft(d.due_by);
  const included = items.filter((i) => i.included);
  const conceding = d.recommendation === "accept" || d.recommendation === "do_not_fight";
  const [verdictLine, ...gapLines] = (d.recommendation_reason || "").split("\n");

  return (
    <div>
      <PageHeader title={d.order_ref || d.external_id} back={{ to: "/", label: "Disputes" }} />
      <div className="p-6">
        {note && (
          <div className="mb-4">
            <Notice tone={note.tone === "ok" ? "success" : note.tone === "warn" ? "warning" : "danger"}>{note.text}</Notice>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-5">
            <Card>
              <Zone first>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] break-words">
                      {d.order_ref || d.external_id}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {REASON_LABEL[d.reason] ?? d.reason} · {d.customer_email || d.customer_name || "no customer on file"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Chip>{d.processor}</Chip>
                      {d.is_physical === 1 && <Chip>physical goods</Chip>}
                      {d.issuer_country && <Chip>issuer {d.issuer_country}</Chip>}
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <div className="tnum text-[1.375rem] leading-tight font-semibold tracking-[-0.01em]">
                      {money(d.amount_cents, d.currency)}
                    </div>
                    <div className="h-4 text-xs text-muted">
                      {d.outcome
                        ? `Closed · ${d.outcome}`
                        : due
                          ? due.label
                          : "no deadline on file"}
                    </div>
                  </div>
                </div>
              </Zone>

              <Zone label="Delivery record">
                {carrier.length === 0 ? (
                  <p className="text-sm text-muted">
                    {d.is_physical
                      ? "No carrier lookup yet. Assemble the dossier to pull delivery information."
                      : "Not a shipped order, so there is nothing to retrieve from a carrier."}
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {carrier.map((c, i) => {
                      const o = CARRIER_OUTCOME[c.outcome] ?? CARRIER_OUTCOME.error;
                      return (
                        <li key={i} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <Package size={16} className="shrink-0 text-muted" />
                              <span className="text-sm font-medium">{CARRIER_LABEL[c.carrier] ?? c.carrier}</span>
                              <span className="tnum truncate text-sm text-muted">{c.tracking}</span>
                            </div>
                            <Badge tone={o.tone}>{o.label}</Badge>
                          </div>
                          {(c.delivery_address || c.detail) && (
                            <p className="mt-1.5 text-sm text-muted">
                              {c.delivery_address && (
                                <>
                                  Delivered to {c.delivery_address}
                                  {c.address_match === 1 && (
                                    <span className="text-success"> · matches the order address</span>
                                  )}
                                  {c.address_match === 0 && (
                                    <span className="font-medium text-danger">
                                      {" "}· does NOT match the order address
                                    </span>
                                  )}
                                  {c.address_match === null && (
                                    <span> · not comparable</span>
                                  )}
                                  {c.detail ? ". " : ""}
                                </>
                              )}
                              {c.detail}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Zone>

              <Zone
                label="Evidence"
                count={`${included.length} of ${items.length} included`}
                action={
                  embedded ? (
                    <button
                      type="button"
                      onClick={() => setDossierOpen(!dossierOpen)}
                      aria-expanded={dossierOpen}
                      className={`${buttonClass("ghost")} -mr-2`}
                    >
                      <FileText size={16} /> {dossierOpen ? "Hide dossier" : "Open dossier"}
                    </button>
                  ) : (
                    <a
                      href={`/api/disputes/${d.id}/dossier.pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className={`${buttonClass("ghost")} -mr-2 no-underline`}
                    >
                      <FileText size={16} /> Open dossier
                    </a>
                  )
                }
              >
                {dossierOpen ? (
                  <iframe
                    title="Evidence dossier"
                    src={`/api/disputes/${d.id}/dossier.pdf?format=html`}
                    className="mb-4 h-[32rem] w-full rounded-sm bg-surface shadow-edge"
                  />
                ) : null}
                {items.length === 0 ? (
                  <p className="text-sm text-muted">
                    Nothing gathered yet. Assemble the dossier to collect what the processor and carriers hold.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {items.map((it) => (
                      <li key={it.id} className={`py-3 first:pt-0 last:pb-0 ${it.included ? "" : "opacity-60"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{it.title}</p>
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              <Chip>{KIND_LABEL[it.kind] ?? it.kind}</Chip>
                              <Chip>{SOURCE_LABEL[it.source] ?? it.source}</Chip>
                              {it.file_key && <Chip>{Math.round(it.file_bytes / 1024)} KB file</Chip>}
                            </div>
                            {it.body && (
                              <p className="mt-1.5 line-clamp-3 text-sm whitespace-pre-wrap text-muted">
                                {it.body}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            className="-mr-2"
                            onClick={async () => {
                              await api.toggleEvidence(it.id, !it.included);
                              await load();
                            }}
                          >
                            {it.included ? <X size={16} /> : <Check size={16} />}
                            {it.included ? "Exclude" : "Include"}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Zone>
            </Card>
          </div>

          {/* The decision column. One ink action on the screen, and it is here. */}
          <div className="min-w-0 space-y-5">
            <Card>
              <Zone label="Assessment" first>
                <Badge
                  tone={
                    d.recommendation === "fight"
                      ? "success"
                      : d.recommendation === "accept"
                        ? "danger"
                        : d.recommendation === "do_not_fight"
                          ? "warning"
                          : "neutral"
                  }
                >
                  {d.recommendation === "fight"
                    ? "Worth fighting"
                    : d.recommendation === "accept"
                      ? "Concede this one"
                      : d.recommendation === "do_not_fight"
                        ? "Weak case"
                        : "Not scored yet"}
                </Badge>
                {verdictLine && (
                  <p className="mt-3 text-sm text-muted">{verdictLine}</p>
                )}
                {gapLines.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {gapLines.map((g, i) => (
                      <li key={i} className="flex gap-1.5 text-sm text-muted">
                        <CircleAlert size={14} className="mt-0.5 shrink-0 text-warning-solid" />
                        {g.replace(/^Missing: /, "")}
                      </li>
                    ))}
                  </ul>
                )}
              </Zone>

              <Zone label="Actions">
                <div className="flex flex-col items-start gap-2">
                  <Button onClick={() => act("prepare")} disabled={Boolean(busy)}>
                    <Sparkles size={16} />
                    {busy === "prepare" ? "Assembling…" : "Assemble dossier"}
                  </Button>

                  <Button onClick={() => act("stage")} disabled={Boolean(busy) || Boolean(d.outcome)}>
                    <FileText size={16} />
                    {busy === "stage" ? "Staging…" : "Save as draft"}
                  </Button>

                  <div>
                    {/* The single ink action is whatever the assessment
                        recommends. On a dispute we are telling the merchant to
                        concede, a solid Submit would push them toward the thing
                        the panel above just argued against. */}
                    <Button
                      variant={conceding ? "secondary" : "primary"}
                      onClick={() => act("submit", conceding)}
                      disabled={Boolean(busy) || Boolean(d.outcome)}
                    >
                      <Send size={16} />
                      {busy === "submit"
                        ? "Submitting…"
                        : conceding
                          ? "Submit anyway"
                          : "Submit to the bank"}
                    </Button>
                    <p className="mt-2 text-xs text-muted">
                      {conceding
                        ? "This goes against the assessment above. Evidence can only be sent once."
                        : "Evidence can only be sent once, and cannot be revised afterwards."}
                    </p>
                  </div>
                </div>
              </Zone>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
