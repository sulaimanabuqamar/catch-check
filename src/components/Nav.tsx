"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "./useLang";
import CameraInput from "./CameraInput";
import { track } from "@/lib/track";
import {
  CameraIcon,
  FishIcon,
  HomeIcon,
  SettingsIcon,
  TripsIcon,
} from "./icons";

export default function Nav() {
  const path = usePathname();
  const { t } = useLang();
  const tab = (href: string, label: string, Icon: () => React.ReactElement) => {
    const active = href === "/" ? path === "/" : path.startsWith(href);
    return (
      <Link
        href={href}
        className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs ${active ? "text-ink" : "text-ink-soft/70"}`}
        aria-current={active ? "page" : undefined}
        onClick={() =>
          track("tab_click", { tab: href === "/" ? "home" : href.slice(1) })
        }
      >
        <Icon />
        <span className={active ? "font-medium" : ""}>{label}</span>
      </Link>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-stretch">
        {tab("/", t.home, HomeIcon)}
        {tab("/fish", t.fish, FishIcon)}
        <div className="flex flex-1 items-center justify-center">
          <CameraInput
            ariaLabel={t.camera}
            className="flex h-11 w-16 items-center justify-center rounded-xl bg-sea text-white active:bg-sea-dark"
          >
            <CameraIcon />
          </CameraInput>
        </div>
        {tab("/trips", t.trips, TripsIcon)}
        {tab("/settings", t.settings, SettingsIcon)}
      </div>
    </nav>
  );
}
