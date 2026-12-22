// Line icons drawn to sit beside SF Pro text (about the weight of SF Symbols "regular").
const base = {
  width: 26,
  height: 26,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
type P = { size?: number; className?: string };
const sized = ({ size, className }: P) => ({ ...base, ...(size ? { width: size, height: size } : {}), className });

export const HomeIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M3.5 10.5 12 3.8l8.5 6.7" />
    <path d="M5.8 9v10.7h12.4V9" />
    <path d="M10 19.7v-5.4h4v5.4" />
  </svg>
);
export const FishIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M2.5 12c3-4.6 8.8-5.8 12.8-2.8L20.5 6v12l-5.2-3.2c-4 3-9.8 1.8-12.8-2.8Z" />
    <circle cx="8" cy="11.2" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);
export const TripsIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M3.5 16.5h17l-2.6 3.7H6.1Z" />
    <path d="M12 3.5v13" />
    <path d="M12 3.5l6.5 10.5H12" />
    <path d="M12 7.5 7 14h5" />
  </svg>
);
export const SettingsIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M18.80 10.35 L21.10 10.61 L21.10 13.39 L18.80 13.65 L17.98 15.65 L19.41 17.45 L17.45 19.41 L15.65 17.98 L13.65 18.80 L13.39 21.10 L10.61 21.10 L10.35 18.80 L8.35 17.98 L6.55 19.41 L4.59 17.45 L6.02 15.65 L5.20 13.65 L2.90 13.39 L2.90 10.61 L5.20 10.35 L6.02 8.35 L4.59 6.55 L6.55 4.59 L8.35 6.02 L10.35 5.20 L10.61 2.90 L13.39 2.90 L13.65 5.20 L15.65 6.02 L17.45 4.59 L19.41 6.55 L17.98 8.35Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const CameraIcon = (p: P = {}) => (
  <svg {...sized(p)}>
    <path d="M3 8.6A1.6 1.6 0 0 1 4.6 7h2.3l1.7-2.5h6.8L17.1 7h2.3A1.6 1.6 0 0 1 21 8.6v9.2a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 17.8Z" />
    <circle cx="12" cy="13" r="3.6" />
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
  <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="rtl:-scale-x-100">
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
