export function Icon({
  name,
  size = 20,
}: {
  name:
    | "grid"
    | "file"
    | "key"
    | "settings"
    | "activity"
    | "upload"
    | "copy"
    | "folder"
    | "arrow"
    | "check"
    | "chevron"
    | "database"
    | "link"
    | "lock"
    | "menu"
    | "globe"
    | "download"
    | "server"
    | "shield"
    | "x";
  size?: number;
}) {
  const paths: Record<typeof name, React.ReactNode> = {
    grid: (
      <>
        {[3, 14].flatMap((x) =>
          [3, 14].map((y) => (
            <rect key={x + "-" + y} x={x} y={y} width="7" height="7" rx="1.6" />
          )),
        )}
      </>
    ),
    file: <path d="M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4" />,
    key: (
      <>
        <circle cx="8" cy="15" r="5" />
        <path d="M12 11l9-9m-5 5 3 3m0-6 2 2" />
      </>
    ),
    settings: (
      <>
        <path d="M3 7h4m4 0h10M3 17h10m4 0h4" />
        <circle cx="9" cy="7" r="2.5" />
        <circle cx="15" cy="17" r="2.5" />
      </>
    ),
    activity: <path d="M2 12h5l3-9 4 18 3-9h5" />,
    upload: <path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5" />,
    copy: (
      <>
        <rect x="8" y="8" width="12" height="13" rx="2" />
        <path d="M15 5V3H4v12h1" />
      </>
    ),
    folder: <path d="M3 6v13h18V7H11L9 4H3z" />,
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m8 10 4 4 4-4" />,
    database: (
      <>
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5" />
        <path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3" />
      </>
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
        <path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="3" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
    download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />,
    globe: (
      <>
        <circle cx="12" cy="12" r="9.5" />
        <ellipse cx="12" cy="12" rx="4" ry="9.5" />
        <path d="M2.5 12h19" />
      </>
    ),
    server: (
      <>
        <rect x="3" y="4" width="18" height="6" rx="2" />
        <rect x="3" y="14" width="18" height="6" rx="2" />
        <path d="M7 7h.01M7 17h.01" />
      </>
    ),
    shield: (
      <>
        <path d="M12 3 4.5 6v5.5c0 4.7 3.1 8 7.5 9.5 4.4-1.5 7.5-4.8 7.5-9.5V6L12 3Z" />
        <path d="m9 12 2 2 4-5" />
      </>
    ),
    x: <path d="m6 6 12 12M18 6 6 18" />,
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
