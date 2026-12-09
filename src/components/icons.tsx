const base = {
  width: 26,
  height: 26,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const HomeIcon = () => (
  <svg {...base}>
    <path d="M3 11 12 4l9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
);
export const FishIcon = () => (
  <svg {...base}>
    <path d="M2 12c3-5 9-6 13-3l5-3v12l-5-3c-4 3-10 2-13-3Z" />
    <circle cx="8" cy="11" r="0.8" fill="currentColor" />
  </svg>
);
export const CameraIcon = () => (
  <svg {...base} width={30} height={30}>
    <path d="M4 8h3l2-3h6l2 3h3v11H4Z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const TripsIcon = () => (
  <svg {...base}>
    <path d="M3 16h18l-2 4H5Z" />
    <path d="M12 3v13" />
    <path d="M12 4l6 9h-6" />
  </svg>
);
export const SettingsIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
  </svg>
);
export const ChevronIcon = () => (
  <svg {...base} width={20} height={20} className="rtl:-scale-x-100">
    <path d="m9 6 6 6-6 6" />
  </svg>
);
