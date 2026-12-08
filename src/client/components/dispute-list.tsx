import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, RefreshCw, Settings as SettingsIcon } from "lucide-react";
import { api, daysLeft, money, REASON_LABEL, type Dispute } from "../api";
import { Badge, Button, buttonClass, Chip, Empty, Notice, PageHeader, Segmented, Skeleton, type Tone } from "./ui";

const VERDICT: Record<string, { tone: Tone; label: string }> = {
  fight: { tone: "success", label: "Worth fighting" },
  do_not_fight: { tone: "warning", label: "Weak case" },
  accept: { tone: "danger", label: "Concede" },
  pending: { tone: "neutral", label: "Not scored" },
};

const COLUMNS = ["Due", "Order", "Customer", "Reason", "Assessment", "Amount"];

export function DisputeList() {
  const [rows, setRows] = useState<Dispute[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await api.disputes(filter === "open" ? { open: "true" } : {});
      setRows(res.disputes);
      setTotal(res.total);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => { void load(); }, [filter]);

  async function sync() {
    setBusy(true);
    try {
      await api.sync();
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Disputes" count={loaded ? `${total} ${filter === "open" ? "open" : "total"}` : undefined}>
        <Segmented
          label="Which disputes"
          value={filter}
          onChange={setFilter}
          options={[{ value: "open", label: "Open" }, { value: "all", label: "All" }]}
        />
        <Button onClick={sync} disabled={busy}>
          <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
          {busy ? "Syncing" : "Sync processors"}
        </Button>
      </PageHeader>

      {error && <div className="px-4 pt-4"><Notice tone="danger">{error}</Notice></div>}

      {/* Full-bleed: the table runs on the white pane, not inside a second frame. */}
      {(rows.length > 0 || !loaded) && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[0.8125rem]">
            <thead>
              <tr className="border-b border-border">
                {COLUMNS.map((h, i) => (
                  <th
                    key={h}
                    className={`h-8 px-3 font-medium whitespace-nowrap text-muted ${
                      i === 5 ? "pr-4 text-right" : "text-left"
                    } ${i === 0 ? "pl-4" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!loaded &&
                [0, 1, 2].map((i) => (
                  <tr key={i} className="h-8 border-b border-rule">
                    {COLUMNS.map((h, j) => (
                      <td key={h} className={`px-3 ${j === 0 ? "pl-4" : ""} ${j === 5 ? "pr-4" : ""}`}>
                        <Skeleton className={j === 5 ? "ml-auto w-12" : "w-20"} />
                      </td>
                    ))}
                  </tr>
                ))}
              {rows.map((d) => {
                const due = daysLeft(d.due_by);
                const verdict = VERDICT[d.recommendation] ?? VERDICT.pending;
                return (
                  <tr key={d.id} className="h-8 border-b border-rule transition-colors hover:bg-sunken">
                    <td className="pr-3 pl-4 whitespace-nowrap">
                      {d.outcome ? (
                        <Badge tone={d.outcome === "won" ? "success" : "neutral"}>
                          {d.outcome === "won" ? "Won" : d.outcome === "lost" ? "Lost" : "Closed"}
                        </Badge>
                      ) : due ? (
                        <span className={due.urgent ? "font-medium text-danger" : "text-muted"}>
                          {due.urgent && <AlertTriangle size={14} className="mr-1 inline align-[-2px]" />}
                          {due.label}
                        </span>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </td>
                    <td className="px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Link to={`/disputes/${d.id}`} className="font-medium">
                          {d.order_ref || d.external_id.slice(0, 18)}
                        </Link>
                        <Chip>{d.processor}</Chip>
                        {d.is_physical === 1 && <Chip>shipped</Chip>}
                      </span>
                    </td>
                    <td className="px-3 text-muted">{d.customer_email || d.customer_name || "—"}</td>
                    <td className="px-3 whitespace-nowrap">{REASON_LABEL[d.reason] ?? d.reason}</td>
                    <td className="px-3">
                      <Badge tone={verdict.tone}>{verdict.label}</Badge>
                    </td>
                    <td className="tnum pr-4 pl-3 text-right font-medium">{money(d.amount_cents, d.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="h-8">
                  <td colSpan={5} className="pr-3 pl-4 font-medium text-muted">
                    {rows.length} shown
                  </td>
                  <td className="tnum pr-4 pl-3 text-right font-semibold">
                    {money(
                      rows.reduce((sum, r) => sum + r.amount_cents, 0),
                      rows[0]?.currency ?? "usd",
                    )}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {loaded && rows.length === 0 && !error && (
        filter === "open" ? (
          <Empty
            title="No open disputes"
            detail="Every dispute has been answered or closed. New ones arrive by webhook as soon as a processor opens them."
            action={<Button onClick={() => setFilter("all")}>Show all disputes</Button>}
          />
        ) : (
          <Empty
            title="No disputes yet"
            detail="New disputes arrive by webhook. If you connected a processor that already had history, run Sync to pull it in."
            action={
              <Link to="/settings" className={`${buttonClass("secondary")} no-underline`}>
                <SettingsIcon size={16} />
                Check connections
              </Link>
            }
          />
        )
      )}
    </div>
  );
}
