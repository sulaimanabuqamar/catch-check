"use client";

// The app's iOS building blocks, after Apple's Human Interface Guidelines: a navigation bar whose large
// title shrinks into the bar on scroll, inset grouped lists, switches, segmented controls, one filled
// button per screen, plain tinted text buttons, bottom sheets with a grabber, and alerts.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BackChevron, Checkmark, Chevron, SearchIcon } from "./icons";

/* ---------------------------------------------------------------- screen + navigation bar */

export function Screen({
  title,
  large = true,
  back,
  leading,
  trailing,
  children,
}: {
  title: string;
  /** large title that shrinks into the bar on scroll (main screens); false for task and detail screens */
  large?: boolean;
  back?: { href: string; label: string };
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(!large);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!large || !ref.current) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting), { rootMargin: "-50px 0px 0px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [large]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const barOn = large ? collapsed : scrolled;
  return (
    <>
      <header
        className={`sticky top-0 z-30 -mx-4 px-2 pt-[env(safe-area-inset-top)] transition-[background-color,border-color] duration-200 ${
          barOn ? "border-b-[0.5px] border-sep bg-bar backdrop-blur-xl backdrop-saturate-150" : "border-b-[0.5px] border-transparent"
        }`}
      >
        <div className="grid h-11 grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* the side columns stay inside their grid cell, so a long back label shortens instead of running under the title */}
          <div className="flex min-w-0 justify-start overflow-hidden">
            {back ? (
              <Link href={back.href} className="flex min-h-11 min-w-0 items-center gap-1.5 px-2 text-body text-accent active:opacity-50">
                <span className="shrink-0"><BackChevron /></span>
                <span className="truncate">{back.label}</span>
              </Link>
            ) : (
              leading
            )}
          </div>
          <p
            className={`max-w-[56vw] truncate text-body font-semibold transition-opacity duration-150 ${large && !collapsed ? "opacity-0" : "opacity-100"}`}
            aria-hidden={large}
          >
            {title}
          </p>
          <div className="flex min-w-0 justify-end">{trailing}</div>
        </div>
      </header>
      {large ? (
        <h1 ref={ref} className="pb-1.5 pt-0.5 text-large font-bold tracking-[0.2px]">
          {title}
        </h1>
      ) : (
        <h1 className="sr-only">{title}</h1>
      )}
      {children}
    </>
  );
}

/* ---------------------------------------------------------------- grouped lists */

export function Section({
  header,
  footer,
  children,
  className = "",
  plain = false,
}: {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /** no rounded group around the children (for content that is not rows) */
  plain?: boolean;
}) {
  return (
    <section className={`mt-8 first:mt-3 ${className}`}>
      {header && <h2 className="px-4 pb-[7px] text-footnote text-label2">{header}</h2>}
      {children !== undefined && children !== null && (plain ? children : <div className="ios-group overflow-hidden rounded-[22px] bg-card">{children}</div>)}
      {footer && <div className="px-4 pt-[7px] text-footnote text-label2">{footer}</div>}
    </section>
  );
}

type RowProps = {
  children: React.ReactNode;
  sub?: React.ReactNode;
  detail?: React.ReactNode;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  checked?: boolean;
  tone?: "default" | "accent" | "destructive";
  /** where the separator above this row starts, from the leading edge */
  inset?: number;
  ariaLabel?: string;
  className?: string;
  external?: boolean;
};

export function Row({ children, sub, detail, leading, trailing, href, onClick, chevron, checked, tone = "default", inset, ariaLabel, className = "", external }: RowProps) {
  const color = tone === "accent" ? "text-accent" : tone === "destructive" ? "text-release" : "text-label";
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center">{leading}</span>}
      <span className="min-w-0 flex-1 text-start">
        <span className={`block text-body ${color}`}>{children}</span>
        {sub && <span className="mt-0.5 block text-footnote text-label2">{sub}</span>}
      </span>
      {detail !== undefined && detail !== null && <span className="shrink-0 text-end text-body text-label2">{detail}</span>}
      {trailing}
      {checked && <Checkmark className="shrink-0 text-accent" />}
      {chevron && <Chevron className="shrink-0 text-label3" />}
    </>
  );
  const cls = `ios-row relative flex min-h-11 w-full items-center gap-3 px-4 py-[11px] ${href || onClick ? "active:bg-fill2" : ""} ${className}`;
  const style = inset !== undefined ? ({ "--sep": `${inset}px` } as React.CSSProperties) : undefined;
  if (href && external)
    return (
      <a href={href} className={cls} style={style} aria-label={ariaLabel} onClick={onClick}>
        {body}
      </a>
    );
  if (href)
    return (
      <Link href={href} className={cls} style={style} aria-label={ariaLabel} onClick={onClick}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls} style={style} aria-label={ariaLabel}>
        {body}
      </button>
    );
  return (
    <div className={cls} style={style} aria-label={ariaLabel}>
      {body}
    </div>
  );
}

/* ---------------------------------------------------------------- controls */

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="flex h-11 shrink-0 items-center">
      <span className={`relative block h-[31px] w-[51px] rounded-full transition-colors duration-200 ${on ? "bg-switch" : "bg-fill2"}`}>
        <span
          className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)] transition-[inset-inline-start] duration-200"
          style={{ insetInlineStart: on ? 22 : 2 }}
        />
      </span>
    </button>
  );
}

export function Segmented<T extends string | number | boolean>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | null;
  options: { value: T; label: React.ReactNode; lang?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-[50px] w-full rounded-full bg-fill p-[3px]">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            lang={o.lang}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-full text-subhead transition-colors ${on ? "bg-seg font-semibold shadow-[0_3px_8px_rgba(0,0,0,0.12),0_0_0_0.5px_rgba(0,0,0,0.04)]" : "font-medium text-label"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** The one filled button of a screen. */
export function PrimaryButton({
  children,
  onClick,
  disabled,
  className = "",
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-body font-semibold text-on-accent active:opacity-80 disabled:opacity-35 ${className}`}
    >
      {children}
    </button>
  );
}
export const primaryClass = "flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-body font-semibold text-on-accent active:opacity-80";
/** Grey-filled button for a choice that is not the screen's main action (iOS "bordered"). */
export const borderedClass = "flex min-h-11 items-center justify-center rounded-full bg-fill px-4 text-body font-semibold text-accent active:opacity-60";
/** Plain tinted text button. */
export const textButtonClass = "inline-flex min-h-11 items-center justify-center px-2 text-body text-accent active:opacity-50 disabled:opacity-35";

export function TextButton({ children, onClick, className = "", disabled }: { children: React.ReactNode; onClick?: () => void; className?: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${textButtonClass} ${className}`}>
      {children}
    </button>
  );
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex h-11 items-center gap-2 rounded-full bg-fill px-3.5 text-label2">
      <SearchIcon />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        type="search"
        enterKeyHint="search"
        className="h-full min-w-0 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label2"
      />
    </label>
  );
}

/** A round checkmark, like a selection circle in Mail or Reminders. */
export function CheckCircle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} className="peer absolute inset-0 cursor-pointer opacity-0" />
      <span className={`flex h-[24px] w-[24px] items-center justify-center rounded-full ${checked ? "bg-accent text-on-accent" : "border-[1.5px] border-label3"} peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent`}>
        {checked && <Checkmark className="h-3 w-3" />}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------- sheets and alerts */

function useEsc(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      html.style.overflow = before;
    };
  }, [open, onClose]);
}

/** Bottom sheet with a grabber. Tap outside or swipe the grabber down to close. */
export function Sheet({
  open,
  onClose,
  title,
  done,
  children,
  grouped = false,
  bare = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** title for screen readers only (the sheet shows its own heading) */
  bare?: boolean;
  /** label of a "Done" text button at the top trailing edge */
  done?: string;
  children: React.ReactNode;
  /** grey grouped background, for sheets that hold grouped lists */
  grouped?: boolean;
}) {
  useEsc(open, onClose);
  const start = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="scrim-in absolute inset-0 bg-scrim" onClick={onClose} />
      <div
        className={`sheet-up absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-md flex-col rounded-t-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.18)] ${grouped ? "bg-bg" : "bg-raised"}`}
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
      >
        <div
          className="flex h-6 shrink-0 cursor-grab touch-none items-start justify-center pt-[6px]"
          onPointerDown={(e) => {
            start.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => start.current !== null && setDrag(Math.max(0, e.clientY - start.current))}
          onPointerUp={() => {
            if (drag > 90) onClose();
            start.current = null;
            setDrag(0);
          }}
        >
          <span className="h-[5px] w-9 rounded-full bg-label3" aria-hidden />
        </div>
        {((title && !bare) || done) && (
          <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-2 pb-1">
            <span />
            <p className="truncate text-body font-semibold">{bare ? "" : title}</p>
            <span className="justify-self-end">
              {done && (
                <button type="button" onClick={onClose} className={`${textButtonClass} font-semibold`}>
                  {done}
                </button>
              )}
            </span>
          </div>
        )}
        <div className="overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+20px)]">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export type AlertAction = { label: string; onPress: () => void; style?: "default" | "cancel" | "destructive" };

/** iOS alert: a title, a short message and two or three choices. */
export function Alert({ open, title, message, actions }: { open: boolean; title: string; message?: string; actions: AlertAction[] }) {
  const cancel = actions.find((a) => a.style === "cancel");
  useEsc(open, () => cancel?.onPress());
  if (!open || typeof document === "undefined") return null;
  const row = actions.length === 2;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-10" role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="scrim-in absolute inset-0 bg-scrim" />
      <div className="alert-in alert-glass relative w-full max-w-[300px] overflow-hidden rounded-[26px] text-center">
        <div className="px-5 pb-4 pt-5">
          <p className="text-body font-semibold">{title}</p>
          {message && <p className="mt-1 text-footnote text-label">{message}</p>}
        </div>
        <div className={`border-t-[0.5px] border-sep ${row ? "grid grid-cols-2" : ""}`}>
          {actions.map((a, i) => (
            <button
              key={a.label}
              type="button"
              onClick={a.onPress}
              className={`min-h-11 w-full px-3 py-[11px] text-body active:bg-fill2 ${a.style === "destructive" ? "text-release" : "text-accent"} ${
                a.style === "cancel" ? "font-semibold" : ""
              } ${i > 0 ? (row ? "border-s-[0.5px] border-sep" : "border-t-[0.5px] border-sep") : ""}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
