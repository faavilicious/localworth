// LocalWorth mark: an "L" whose foot carries a small rising price line.
export default function Logo({ size = 40, title }: { size?: number; title?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id="lw-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c084fc" />
          <stop offset="1" stopColor="#7e22ce" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="#07060b" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="13.5" fill="none" stroke="#2b2142" strokeWidth="3" />
      <path d="M19 13 V45 H47" fill="none" stroke="url(#lw-logo-g)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M28 35 L34 28 L39 31 L46 21" fill="none" stroke="#e9d5ff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="46" cy="21" r="3.5" fill="#e9d5ff" />
    </svg>
  );
}
