"use client";

// Floating tab bar (iOS 26 Liquid Glass): navigation only, four tabs, the selected one in the accent colour.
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

export default function Nav() {
  const path = usePathname();
  const { t } = useLang();
  const current = tabFor(path);
  const tab = (href: string, label: string, Icon: (p: { size?: number }) => React.ReactElement) => {
    const active = current === href;
    return (
      <Link
        href={href}
        className={`flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-[2px] rounded-full text-caption2 font-medium transition-colors ${
          active ? "bg-fill text-accent" : "text-label"
        }`}
        aria-current={active ? "page" : undefined}
        onClick={() => track("tab_click", { tab: href === "/" ? "home" : href.slice(1) })}
      >
        <Icon size={25} />
        <span className="max-w-full truncate px-1">{label}</span>
      </Link>
    );
  };
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-5 pb-[max(env(safe-area-inset-bottom),14px)]" aria-label={t.appName}>
      <div className="glass pointer-events-auto mx-auto flex h-[64px] max-w-[372px] items-center gap-1 rounded-full px-[5px]">
        {tab("/", t.home, HomeIcon)}
        {tab("/fish", t.fish, FishIcon)}
        {tab("/trips", t.trips, TripsIcon)}
        {tab("/settings", t.settings, SettingsIcon)}
      </div>
    </nav>
  );
}
