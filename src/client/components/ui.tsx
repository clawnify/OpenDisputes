import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/**
 * Chips are facts, badges are signals. Keeping them as two components rather
 * than one with a variant prop is deliberate — the distinction is the thing
 * people get wrong, and a shared component invites conflating them.
 * Every pill is 20px tall with 13px text.
 */
export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center rounded-xs bg-sunken px-2 text-[0.8125rem] leading-5 whitespace-nowrap text-muted">
      {children}
    </span>
  );
}

export type Tone = "neutral" | "success" | "warning" | "danger";

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const tones = {
    neutral: "bg-sunken text-muted",
    success: "bg-success-tint text-success",
    warning: "bg-warning-tint text-warning",
    danger: "bg-danger-tint text-danger",
  } as const;
  return (
    <span
      className={`inline-flex h-5 items-center gap-1 rounded-full px-2 text-[0.8125rem] leading-5 font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** A note in a status hue: tint fill, text role, no border. */
export function Notice({ tone, children }: { tone: Exclude<Tone, "neutral">; children: ReactNode }) {
  const tones = {
    success: "bg-success-tint text-success",
    warning: "bg-warning-tint text-warning",
    danger: "bg-danger-tint text-danger",
  } as const;
  return <p className={`rounded-sm px-3 py-2 text-sm ${tones[tone]}`}>{children}</p>;
}

/**
 * The page toolbar: 40px, the title at 14px / 600 with its count beside it,
 * actions at the trailing edge. Its bottom rule meets the sidebar's brand row.
 */
export function PageHeader({
  title,
  count,
  back,
  children,
}: {
  title: string;
  count?: string;
  back?: { to: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border px-4 py-1">
      <div className="flex min-w-0 items-center gap-1.5">
        {back && (
          <>
            <Link to={back.to} className={`${buttonClass("ghost")} -ml-2 no-underline`}>
              <ArrowLeft size={16} />
              {back.label}
            </Link>
            <span className="text-sm text-muted">/</span>
          </>
        )}
        <h1 className="truncate text-sm leading-5 font-semibold">{title}</h1>
        {count && <span className="tnum text-[0.8125rem] whitespace-nowrap text-muted">{count}</span>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-1.5">{children}</div>}
    </header>
  );
}

/** A labeled zone of a card. Every one after the first draws its own top hairline. */
export function Zone({
  label,
  count,
  action,
  first,
  children,
}: {
  label?: string;
  count?: string;
  action?: ReactNode;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`p-5 ${first ? "" : "border-t border-border"}`}>
      {label && (
        <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
          <h2 className="text-[0.9375rem] font-semibold">
            {label}
            {count && <span className="tnum ml-2 text-[0.8125rem] font-normal text-muted">{count}</span>}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A card: white, and its edge is an inset ring, not a painted border. */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-md bg-surface shadow-edge ${className}`}>{children}</div>;
}

type Variant = "primary" | "secondary" | "ghost";

/** The button recipe, for a link that has to look like one. */
export function buttonClass(variant: Variant = "secondary") {
  const variants = {
    primary: "bg-primary text-on-primary shadow-solid hover:bg-primary-hover pl-1.5 pr-2",
    secondary: "bg-surface text-foreground shadow-raised hover:bg-sunken pl-1.5 pr-2",
    ghost: "text-muted hover:bg-sunken hover:text-foreground px-2",
  } as const;
  return `inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-sm text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]}`;
}

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: Variant;
  type?: "button" | "submit";
  className?: string;
};

export function Button({
  children, onClick, disabled, variant = "secondary", type = "button", className = "",
}: ButtonProps) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${buttonClass(variant)} ${className}`}>
      {children}
    </button>
  );
}

/** A two-way view switch: a sunken track with the chosen value raised. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-7 items-center rounded-sm bg-sunken p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-6 rounded-[0.375rem] px-2.5 text-sm font-medium transition-colors ${
            value === o.value ? "bg-surface text-foreground shadow-raised" : "text-muted hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A stat tile: the value first, the label under it, then a fixed-height meta
 * line so toggling state never shifts layout.
 */
export function Stat({ value, label, meta }: { value: string; label: string; meta?: string }) {
  return (
    <div className="rounded-md bg-surface px-3 py-2.5 shadow-edge">
      <div className="tnum text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] text-foreground">{value}</div>
      <div className="mt-1 text-[0.8125rem] font-medium text-muted">{label}</div>
      <div className="h-4 truncate text-xs text-muted">{meta ?? ""}</div>
    </div>
  );
}

/** An empty state: what is missing, and the way forward. Never inside a card. */
export function Empty({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return (
    <div className="px-5 py-16 text-center">
      <p className="text-[0.9375rem] font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{detail}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** One bar of a loading skeleton. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton h-3 ${className}`} />;
}
