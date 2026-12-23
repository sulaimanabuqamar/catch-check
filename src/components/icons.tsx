// Line icons drawn to sit beside IBM Plex Sans.
const base = {
  width: 26,
  height: 26,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
type P = { size?: number; className?: string };
const sized = ({ size, className }: P) => ({ ...base, ...(size ? { width: size, height: size } : {}), className });

export const HomeIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M4 10.2 12 3.4l8 6.8v8.6a1.6 1.6 0 0 1-1.6 1.6h-3.5v-4.8a1 1 0 0 0-1-1h-3.8a1 1 0 0 0-1 1v4.8H5.6A1.6 1.6 0 0 1 4 18.8Z" />
  </svg>
);
export const FishIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M2.6 12c2.6-4.3 8.6-5.4 12.6-1.9L21 6.7v10.6l-5.8-3.4C11.2 17.4 5.2 16.3 2.6 12Z" />
    <circle cx="7.6" cy="11.3" r="1.15" fill="currentColor" stroke="none" />
  </svg>
);
export const TripsIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M3 16h18l-2 4H5Z" />
    <path d="M12 3v13" />
    <path d="M12 4l6 9h-6" />
  </svg>
);
export const SettingsIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3v2.9M12 18.1V21M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M3 12h2.9M18.1 12H21M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
  </svg>
);
/** Check a fish: a fish inside a scan frame. */
export const ScanFishIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M2.5 7.5V5a2.5 2.5 0 012.5-2.5h2.5M16.5 2.5H19A2.5 2.5 0 0121.5 5v2.5M21.5 16.5V19a2.5 2.5 0 01-2.5 2.5h-2.5M7.5 21.5H5A2.5 2.5 0 012.5 19v-2.5" />
    <path d="M5.5 12c2-3.3 6.5-4.2 9.5-1l3.5-2.3v6.6L15 13c-3 3.2-7.5 2.3-9.5-1z" fill="currentColor" strokeWidth="1.2" />
  </svg>
);
export const PhotoIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="m3.5 17 5-5 4 4 3-3 5 5" />
  </svg>
);
export const MapIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M9 4.5 3.5 6.7v12.8L9 17.3l6 2.2 5.5-2.2V4.5L15 6.7Z" />
    <path d="M9 4.5v12.8M15 6.7v12.8" />
  </svg>
);
export const CatchIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M5.5 10c1.4-2 4-2.4 5.8-1.2l2.2-1.3v5l-2.2-1.3C9.5 12.4 6.9 12 5.5 10Z" />
    <path d="M10.5 15.5c1.4-2 4-2.4 5.8-1.2" />
  </svg>
);

export const Chevron = ({ className }: { className?: string }) => (
  <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`rtl:-scale-x-100 ${className ?? ""}`}>
    <path d="m1.5 1.5 5 5.5-5 5.5" />
  </svg>
);
export const BackChevron = () => (
  <svg width="9" height="16" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="rtl:-scale-x-100">
    <path d="M10 2 2 10l8 8" />
  </svg>
);
export const Checkmark = ({ className }: { className?: string }) => (
  <svg width="16" height="14" viewBox="0 0 16 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
    <path d="m1.5 7.5 4.5 4.5 8.5-10" />
  </svg>
);
export const SearchIcon = () => (
  <svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
    <circle cx="7" cy="7" r="5.5" />
    <path d="m11.2 11.2 4.3 4.3" />
  </svg>
);
