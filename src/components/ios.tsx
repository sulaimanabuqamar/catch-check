"use client";

// The app's building blocks: how an iPhone app works (a large title that shrinks into the bar on scroll, a back
// button, switches, segmented controls, one filled button per screen, menus and sheets from the bottom, alerts)
// in Catch Check's own look: the sea page, IBM Plex, plain rows with thin lines instead of white boxes.
import { useEffect, useRef, useState } from "react";
import FishPhoto from "./FishPhoto";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BackChevron, Checkmark, Chevron, SearchIcon } from "./icons";

/* ---------------------------------------------------------------- screen + navigation bar */

export function Screen({
  title,
  large = true,
  bareTitle = false,
  bareBar = false,
  back,
  leading,
  trailing,
  children,
}: {
  title: string;
  /** large title that shrinks into the bar on scroll (main screens); false for task and detail screens */
  large?: boolean;
  /** the title is for screen readers only (the result, where the answer is the title) */
  bareTitle?: boolean;
  /** no small title on scroll, only the strip behind the phone's status bar (Home) */
  bareBar?: boolean;
  back?: { href: string; label: string; onClick?: () => void };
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
  // a large title starts right under the status bar: its small bar takes no room and appears on scroll
  const over = large && !back && !leading && !trailing;
  return (
    <>
      {bareBar && <div className="sticky top-0 z-30 -mx-page -mb-[env(safe-area-inset-top)] h-[env(safe-area-inset-top)] bg-bar backdrop-blur-xl" aria-hidden />}
      {!bareBar && (
      <header
        className={`sticky top-0 z-30 -mx-page px-2 pt-[max(calc(env(safe-area-inset-top)-5px),0px)] transition-[background-color,border-color,opacity] duration-200 ${
          barOn ? "border-b border-sep bg-bar backdrop-blur-xl" : "border-b border-transparent"
        } ${over ? `-mb-[calc(max(env(safe-area-inset-top)-5px,0px)+45px)] ${collapsed ? "" : "pointer-events-none opacity-0"}` : ""}`}
      >
        <div className="grid h-11 grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] items-center gap-2">
          {/* a long title moves aside, then shortens, so the back button always shows in full */}
          <div className="flex min-w-0 justify-start overflow-hidden ps-1">
            {back ? (
              <Link href={back.href} onClick={back.onClick} className="flex min-h-11 min-w-0 items-center gap-2 ps-1.5 pe-3 text-body text-label active:opacity-50">
                <span className="shrink-0"><BackChevron /></span>
                <span className="truncate">{back.label}</span>
              </Link>
            ) : (
              leading
            )}
          </div>
          <p
            className={`max-w-[56vw] truncate text-body font-semibold transition-opacity duration-150 ${bareTitle || (large && !collapsed) ? "opacity-0" : "opacity-100"}`}
            aria-hidden={large || bareTitle}
          >
            {bareTitle ? "" : title}
          </p>
          <div className="flex min-w-0 justify-end">{trailing}</div>
        </div>
      </header>
      )}
      {large ? (
        <h1 ref={ref} className={`pb-4 text-[32px] leading-[37px] font-bold ${over ? "pt-[max(calc(env(safe-area-inset-top)+7px),14px)]" : "pt-1"}`}>
          {title}
        </h1>
      ) : (
        <h1 className="sr-only">{title}</h1>
      )}
      {children}
    </>
  );
}

/* ---------------------------------------------------------------- rows */

export function Section({
  header,
  footer,
  children,
  className = "",
  field = false,
}: {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /** the section is one place to type: its heading turns teal while typing */
  field?: boolean;
}) {
  return (
    <section className={`${field ? "type-section " : ""}mt-7 [h1+&]:mt-2 ${className}`}>
      {header && <h2 className="pb-1.5 text-[18px] leading-[22px] font-semibold text-label">{header}</h2>}
      {children !== undefined && children !== null && <div>{children}</div>}
      {footer && <div className="pt-2 text-footnote text-label2">{footer}</div>}
    </section>
  );
}

/** Text typed under a small label, with a line below it. */
export function Field({ label, className = "", ...input }: { label: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="type-line group block pt-[13px]">
      <span className="block text-[14.2px] leading-[18px] text-label2 group-focus-within:text-accent">{label}</span>
      <input
        aria-label={label}
        {...input}
        className={`-mt-[3px] block h-[44px] w-full bg-transparent pb-1 text-[19px] font-semibold text-label outline-none placeholder:font-normal placeholder:text-label3 ${className}`}
      />
    </label>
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
  ariaLabel?: string;
  className?: string;
  external?: boolean;
};

export function Row({ children, sub, detail, leading, trailing, href, onClick, chevron, checked, tone = "default", ariaLabel, className = "", external }: RowProps) {
  const color = tone === "accent" ? "text-accent" : tone === "destructive" ? "text-release" : "text-label";
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center">{leading}</span>}
      <span className="min-w-0 flex-1 text-start">
        <span className={`block text-body ${color}`}>{children}</span>
        {sub && <span className={`mt-0.5 block text-label2 ${leading ? "text-[15px] leading-[19px]" : "text-footnote"}`}>{sub}</span>}
      </span>
      {detail !== undefined && detail !== null && <span className="shrink-0 text-end text-body text-label2">{detail}</span>}
      {trailing}
      {checked && <Checkmark className="shrink-0 text-accent" />}
      {chevron && <Chevron className="shrink-0 text-label2" />}
    </>
  );
  const cls = `ios-row relative flex min-h-[50px] w-full items-center gap-3.5 ${leading ? "py-[9px]" : "py-[13px]"} ${href || onClick ? "active:opacity-60" : ""} ${className}`;
  if (href && external)
    return (
      <a href={href} className={cls} aria-label={ariaLabel} onClick={onClick}>
        {body}
      </a>
    );
  if (href)
    return (
      <Link href={href} className={cls} aria-label={ariaLabel} onClick={onClick}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls} aria-label={ariaLabel}>
        {body}
      </button>
    );
  return (
    <div className={cls} aria-label={ariaLabel}>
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
    <div role="radiogroup" aria-label={label} className="flex h-[44px] w-full rounded-full bg-fill p-[4px]">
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
            className={`flex-1 rounded-full text-[16px] font-semibold transition-colors ${on ? "bg-seg text-label shadow-[0_1px_4px_var(--ios-shadow)]" : "text-label2"}`}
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
      className={`flex h-[56px] w-full items-center justify-center gap-[9px] rounded-full bg-accent px-5 text-[18px] font-semibold text-on-accent active:opacity-80 disabled:opacity-35 ${className}`}
    >
      {children}
    </button>
  );
}
export const primaryClass = "flex h-[56px] w-full items-center justify-center gap-[9px] rounded-full bg-accent px-5 text-[18px] font-semibold text-on-accent active:opacity-80";
/** Softly filled button for a choice that is not the screen's main action. */
export const borderedClass = "flex min-h-11 items-center justify-center rounded-full bg-fill px-4 text-body font-semibold text-accent active:opacity-60";
/** Text button in the bar (Cancel), in the text colour like the back button. */
export const barButtonClass = "inline-flex min-h-11 items-center justify-center px-2 text-body text-label active:opacity-50";
/** Small fish picture at the start of a row. */
/** A small pill at the end of a row for something that opens on the same page (an arrow is only for a new page). */
export function PillButton({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="-my-1.5 inline-flex min-h-11 items-center active:opacity-60">
      <span className="rounded-full bg-fill px-[14px] py-[6px] text-[15px] font-semibold leading-[20px] text-accent">{children}</span>
    </button>
  );
}
export const thumbClass = "h-[52px] w-[76px] rounded-[12px]";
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
    <label className="flex h-11 items-center gap-2 rounded-full bg-fill px-3.5 text-label2 focus-within:text-accent">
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

/** The tick for an agreement. */
export function CheckCircle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <span className="relative -m-2 flex h-11 w-11 shrink-0 items-center justify-center">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} className="peer absolute inset-0 cursor-pointer opacity-0" />
      <span className={`flex h-[28px] w-[28px] items-center justify-center rounded-[8px] ${checked ? "bg-accent text-on-accent" : "border-[1.5px] border-label2"} peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent`}>
        {checked && <Checkmark className="h-[11px] w-[13px]" />}
      </span>
    </span>
  );
}

/** The answer: the whole photo (a tall one is made smaller, never cut) with its coloured block below it. */
export function ResultCard({ photo, id, alt, fill, word, reason }: { photo: string | null; id: string; alt: string; fill: string; word: string; reason: string }) {
  return (
    <div className="mt-[8px] overflow-hidden rounded-[22px]">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt={alt} className="max-h-[clamp(170px,calc(100dvh-485px),300px)] w-full bg-ink object-contain" />
      ) : (
        <FishPhoto id={id} alt={alt} className="aspect-[349/230] w-full" />
      )}
      <div className={`stamp px-[22px] pb-[20px] pt-[18px] text-white ${fill}`}>
        <p className={`font-bold leading-[1.08] ${word.length > 10 ? "text-[clamp(1.75rem,9.2vw,2.3rem)]" : "text-[clamp(2.4rem,12vw,2.94rem)]"}`}>{word}</p>
        <p className="mt-1 text-[18px] leading-6">{reason}</p>
      </div>
    </div>
  );
}
/** Room at the end of a screen for the floating bar of tabs. */
export const tabsRoom = "h-[88px]";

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
  /** the page colour behind the content, for sheets that hold rows */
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
        className={`sheet-up absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-md flex-col rounded-t-[28px] shadow-[0_-8px_40px_var(--ios-shadow)] ${grouped ? "bg-bg" : "bg-raised"}`}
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
          <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-3 pb-1">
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
        <div className="overflow-y-auto px-page pb-[calc(env(safe-area-inset-bottom)+20px)]">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** A menu from the bottom: white groups of choices with Cancel apart, like an iPhone's action sheet. */
export function Menu({ open, onClose, label, cancel, children }: { open: boolean; onClose: () => void; label: string; cancel: string; children: React.ReactNode }) {
  useEsc(open, onClose);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      <div className="scrim-in absolute inset-0 bg-scrim" onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-w-md px-[10px] pb-[max(calc(env(safe-area-inset-bottom)-6px),12px)]">
        <div className="float divide-y divide-sep overflow-hidden rounded-[18px]">{children}</div>
        <button type="button" onClick={onClose} className="float mt-[10px] flex h-[62px] w-full items-center justify-center rounded-[18px] text-[19px] font-semibold text-accent active:bg-fill">
          {cancel}
        </button>
      </div>
    </div>,
    document.body,
  );
}
export const menuItemClass = "flex h-[62.5px] w-full cursor-pointer items-center justify-center text-[19px] text-accent active:bg-fill";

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
      <div className="alert-in float relative w-full max-w-[310px] overflow-hidden rounded-[22px] text-center">
        <div className="px-5 pb-4 pt-5">
          <p className="text-body font-semibold">{title}</p>
          {message && <p className="mt-1.5 text-subhead text-label2">{message}</p>}
        </div>
        <div className={`border-t border-sep ${row ? "grid grid-cols-2" : ""}`}>
          {actions.map((a, i) => (
            <button
              key={a.label}
              type="button"
              onClick={a.onPress}
              className={`min-h-11 w-full px-3 py-[13px] text-body active:bg-fill ${a.style === "destructive" ? "text-release" : "text-accent"} ${
                a.style === "cancel" ? "font-semibold" : ""
              } ${i > 0 ? (row ? "border-s border-sep" : "border-t border-sep") : ""}`}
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
