"use client";

// Floating bar of tabs: navigation only, four tabs, the open one in teal on a pale pill.
// The camera is not a tab: checks start from the button on Home.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "./useLang";
import { track } from "@/lib/track";
import { FishIcon, HomeIcon, SettingsIcon, TripsIcon } from "./icons";

/** Which tab a screen belongs to: pushed screens keep their tab selected. */
export function tabFor(path: string) {
  if (path.startsWith("/fish")) return "/fish";
  if (path.startsWith("/trips")) return "/trips";
  if (path.startsWith("/settings") || path.startsWith("/plans") || path.startsWith("/fleet")) return "/settings";
  return "/";
}

/** `onLeave`: the result screen clears its photo when a tab is tapped. */
export default function Nav({ onLeave }: { onLeave?: () => void } = {}) {
  const path = usePathname();
  const { t } = useLang();
  const current = tabFor(path);
  const tab = (href: string, label: string, Icon: (p: { size?: number }) => React.ReactElement) => {
    const active = current === href;
    return (
      <Link
        href={href}
        className={`flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-[2px] rounded-full text-caption2 font-semibold transition-colors ${
          active ? "bg-tab text-accent" : "text-label"
        }`}
        aria-current={active ? "page" : undefined}
        onClick={() => {
          track("tab_click", { tab: href === "/" ? "home" : href.slice(1) });
          onLeave?.();
        }}
      >
        <Icon size={24} />
        <span className="max-w-full truncate px-1">{label}</span>
      </Link>
    );
  };
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-[19.5px] pb-[max(calc(env(safe-area-inset-bottom)-8px),14px)]" aria-label={t.appName}>
      <div className="float pointer-events-auto mx-auto flex h-[66px] max-w-[372px] items-center gap-0.5 rounded-full px-[6px]">
        {tab("/", t.home, HomeIcon)}
        {tab("/fish", t.fish, FishIcon)}
        {tab("/trips", t.trips, TripsIcon)}
        {tab("/settings", t.settings, SettingsIcon)}
      </div>
    </nav>
  );
}
