import { useEffect, useState } from "react";
import { Check, CircleAlert } from "lucide-react";
import { api, money, REASON_LABEL } from "../api";
import { Badge, Button, Card, Chip, PageHeader, Skeleton, Stat, Zone } from "./ui";

/** The loading shape of a page of cards: the header, then bars where the content will be. */
function PageSkeleton({ title }: { title: string }) {
  return (
    <div>
      <PageHeader title={title} />
      <div className="max-w-3xl space-y-3 p-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="w-full" />
        <Skeleton className="w-2/3" />
      </div>
    </div>
  );
}

const AUTO_SUBMIT_CANDIDATES = [
  "product_not_received", "product_unacceptable", "subscription_canceled",
  "fraudulent", "unrecognized", "duplicate",
];

export function SettingsPanel() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.settings>> | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void api.settings().then((r) => {
      setData(r);
      setForm({
        auto_submit: Boolean(r.settings.auto_submit),
        auto_submit_reasons: JSON.parse(String(r.settings.auto_submit_reasons || "[]")),
        refund_policy_text: r.settings.refund_policy_text ?? "",
        cancellation_policy_text: r.settings.cancellation_policy_text ?? "",
        product_description_text: r.settings.product_description_text ?? "",
        policy_url: r.settings.policy_url ?? "",
        // Held as a string in major units because that is how a merchant reads
        // their own fee schedule. Empty stays empty: it round-trips to null,
        // which means "not told", not "free".
        counter_fee: r.settings.counter_fee_cents === null || r.settings.counter_fee_cents === undefined
          ? ""
          : String(Number(r.settings.counter_fee_cents) / 100),
      });
    });
  }, []);

  if (!data) return <PageSkeleton title="Settings" />;

  const reasons = (form.auto_submit_reasons as string[]) ?? [];
  const field = (k: string, label: string, hint: string, rows = 3) => (
    <label className="block">
      <span className="text-[0.8125rem] font-medium text-muted">{label}</span>
      <textarea
        rows={rows}
        value={String(form[k] ?? "")}
        onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        className="input mt-1.5 block px-3 py-2"
      />
      <span className="mt-1 block text-xs text-muted">{hint}</span>
    </label>
  );

  return (
    <div>
      <PageHeader title="Settings" />
      <div className="max-w-3xl space-y-5 p-6">
        <Card>
          <Zone label="Connections" first>
            <div className="space-y-2">
              {[
                ["Stripe", data.connected.stripe, "STRIPE_API_KEY + STRIPE_WEBHOOK_SECRET"],
                ["Shopify", data.connected.shopify, "SHOPIFY_SHOP_DOMAIN + SHOPIFY_ADMIN_TOKEN"],
              ].map(([label, ok, env]) => (
                <div key={String(label)} className="flex items-center justify-between gap-3">
                  <span className="text-sm">{String(label)}</span>
                  {ok ? (
                    <Badge tone="success">
                      <Check size={12} strokeWidth={2.5} /> Connected
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted">Set {String(env)}</span>
                  )}
                </div>
              ))}
            </div>
          </Zone>

          <Zone label="Carrier proof of delivery">
            <p className="mb-3 text-sm text-muted">
              Delivery records are pulled from the carrier's own API where one exists. Anything the
              API cannot serve is handed to your agent, which signs into the carrier portal instead.
            </p>
            <ul className="divide-y divide-border">
              {data.carriers.map((c) => (
                <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{c.label}</span>
                    {c.ready ? (
                      <Badge tone="success">
                        <Check size={12} strokeWidth={2.5} /> API ready
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Agent handles it</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-[0.8125rem] text-muted">{c.note}</p>
                  {c.missing.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {c.missing.map((m) => (
                        <Chip key={m}>{m}</Chip>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Zone>

          <Zone label="Policy text">
            <p className="mb-3 text-sm text-muted">
              Included verbatim in every submission. Write it as the customer saw it at checkout,
              not as a summary.
            </p>
            <div className="space-y-4">
              {field("product_description_text", "What you sell", "One or two sentences an issuer can understand without context.")}
              {field("refund_policy_text", "Refund policy as shown at checkout", "When and where the customer saw it.")}
              {field("cancellation_policy_text", "Cancellation policy as shown at checkout", "Including how a customer cancels.")}
              <label className="block">
                <span className="text-[0.8125rem] font-medium text-muted">Public policy URL</span>
                <input
                  value={String(form.policy_url ?? "")}
                  onChange={(e) => setForm({ ...form, policy_url: e.target.value })}
                  placeholder="https://example.com/legal"
                  className="input mt-1.5 block h-8 px-3"
                />
              </label>
            </div>
          </Zone>

          <Zone label="Response fee">
            <p className="mb-3 text-sm text-muted">
              What your processor charges to submit a response, returned only if you win. Stripe
              charges this on disputes opened after 17 June 2025: 15 USD in the US, Canada and
              Singapore, 20 EUR across most of Europe, 25 AUD in Australia, and nothing in Mexico
              or Japan. It decides whether a small dispute is worth countering, so leaving it blank
              makes this app say the number is missing rather than assume the counter is free.
            </p>
            <label className="block max-w-[16rem]">
              <span className="text-[0.8125rem] font-medium text-muted">
                Fee per response
              </span>
              <input
                inputMode="decimal"
                value={String(form.counter_fee ?? "")}
                onChange={(e) => setForm({ ...form, counter_fee: e.target.value })}
                placeholder="Leave blank if you do not know"
                className="input mt-1.5 block h-8 px-3"
              />
              <span className="mt-1.5 block text-xs text-muted">
                In your settlement currency. Enter 0 if your processor charges nothing.
              </span>
            </label>
          </Zone>

          <Zone label="Automation">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={Boolean(form.auto_submit)}
                onChange={(e) => setForm({ ...form, auto_submit: e.target.checked })}
                className="mt-0.5"
              />
              <span className="text-sm">
                Submit automatically, without waiting for me
                <span className="mt-1 block text-[0.8125rem] text-muted">
                  Off by default. Evidence can only be submitted once, so an automatic mistake cannot
                  be undone. Auto-submit never fires on a dispute the assessment would concede.
                </span>
              </span>
            </label>

            {Boolean(form.auto_submit) && (
              <div className="mt-4">
                <p className="mb-2 flex items-start gap-1.5 text-[0.8125rem] text-muted">
                  <CircleAlert size={14} className="mt-0.5 shrink-0 text-warning-solid" />
                  Promote a reason code only once your own win rate justifies it. Check Performance first.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {AUTO_SUBMIT_CANDIDATES.map((r) => {
                    const on = reasons.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setForm({
                            ...form,
                            auto_submit_reasons: on ? reasons.filter((x) => x !== r) : [...reasons, r],
                          })
                        }
                        className={`h-7 rounded-sm px-2.5 text-[0.8125rem] transition-colors ${
                          on
                            ? "bg-accent-tint font-medium text-accent-text shadow-[inset_0_0_0_1px_var(--color-accent)]"
                            : "bg-surface text-muted shadow-raised hover:bg-sunken hover:text-foreground"
                        }`}
                      >
                        {REASON_LABEL[r] ?? r}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Zone>

          <Zone>
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                onClick={async () => {
                  const raw = String(form.counter_fee ?? "").trim();
                  const parsed = raw === "" ? null : Math.round(Number(raw) * 100);
                  const { counter_fee: _omit, ...rest } = form;
                  await api.saveSettings({
                    ...rest,
                    // A number that will not parse is not a zero fee. Sending
                    // nothing leaves the stored value alone.
                    ...(parsed !== null && !Number.isFinite(parsed)
                      ? {}
                      : { counter_fee_cents: parsed }),
                  });
                  setSaved(true);
                  setTimeout(() => setSaved(false), 2500);
                }}
              >
                Save settings
              </Button>
              <span className="h-4 text-xs text-success">
                {saved ? "Saved." : ""}
              </span>
            </div>
          </Zone>
        </Card>
      </div>
    </div>
  );
}

export function StatsPanel() {
  const [s, setS] = useState<Awaited<ReturnType<typeof api.stats>> | null>(null);
  useEffect(() => { void api.stats().then(setS); }, []);
  if (!s) return <PageSkeleton title="Performance" />;

  const decided = (s.totals.won ?? 0) + (s.totals.lost ?? 0);
  const rate = decided ? Math.round(((s.totals.won ?? 0) / decided) * 100) : null;

  const podDecided = (s.with_pod.pod_won ?? 0) + (s.with_pod.pod_lost ?? 0);
  const noPodDecided = (s.with_pod.nopod_won ?? 0) + (s.with_pod.nopod_lost ?? 0);

  /** Small samples are reported as small, never rounded into a finding. */
  const pct = (won: number, total: number) =>
    total === 0 ? "—" : total < 5 ? `${won}/${total}` : `${Math.round((won / total) * 100)}%`;

  return (
    <div>
      <PageHeader title="Performance" />
      <div className="max-w-5xl space-y-6 p-6">
        <section>
          <h2 className="mb-3 text-[0.9375rem] font-semibold">Overall</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              value={rate === null ? "—" : `${rate}%`}
              label="Win rate"
              meta={decided ? `${decided} decided` : "nothing decided yet"}
            />
            <Stat value={String(s.totals.open ?? 0)} label="Open" meta="awaiting a decision" />
            <Stat
              value={money(s.totals.recovered_cents ?? 0, "usd")}
              label="Recovered"
              meta={`${s.totals.won ?? 0} won`}
            />
            <Stat
              value={money(s.totals.lost_cents ?? 0, "usd")}
              label="Lost"
              meta={`${s.totals.lost ?? 0} lost`}
            />
          </div>
        </section>

        <section>
          <h2 className="text-[0.9375rem] font-semibold">Does proof of delivery actually change the outcome</h2>
          <p className="mt-1 mb-3 text-sm text-muted">
            On your own shipped orders. This is the number that tells you whether chasing carrier
            records is worth it, and nobody else will show it to you.
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              value={pct(s.with_pod.pod_won ?? 0, podDecided)}
              label="With retrieved proof of delivery"
              meta={podDecided ? `${podDecided} decided` : "no data yet"}
            />
            <Stat
              value={pct(s.with_pod.nopod_won ?? 0, noPodDecided)}
              label="Without it"
              meta={noPodDecided ? `${noPodDecided} decided` : "no data yet"}
            />
          </div>
        </section>

        {(s.by_reason.length > 0 || s.by_country.length > 0) && (
          <Card>
            {s.by_reason.length > 0 && (
              <Zone label="By reason code" first>
                <table className="w-full text-[0.8125rem]">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="h-8 text-left font-medium text-muted">Reason</th>
                      <th className="h-8 text-right font-medium text-muted">Decided</th>
                      <th className="h-8 text-right font-medium text-muted">Won</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.by_reason.map((r) => (
                      <tr key={r.reason} className="h-8 border-b border-rule last:border-0">
                        <td>{REASON_LABEL[r.reason] ?? r.reason}</td>
                        <td className="tnum text-right">{r.decided}</td>
                        <td className="tnum text-right">{pct(r.won, r.decided)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Zone>
            )}

            {s.by_country.length > 0 && (
              <Zone label="By issuer country" first={s.by_reason.length === 0}>
                <div className="flex flex-wrap gap-1.5">
                  {s.by_country.map((c) => (
                    <Chip key={c.issuer_country}>
                      <span className="font-medium text-foreground">{c.issuer_country}</span>
                      <span className="tnum ml-1.5">
                        {pct(c.won, c.decided)} of {c.decided}
                      </span>
                    </Chip>
                  ))}
                </div>
              </Zone>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
