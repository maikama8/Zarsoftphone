/** Graphite handset badge used in the title rail. */
export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Zarsip"
      role="img"
    >
      <rect width="28" height="28" rx="7" fill="#272a2e" />
      <rect width="28" height="28" rx="7" fill="url(#zarsipBadge)" />
      <path
        d="M9.2 7.4h2.1l1.1 2.8-1.4 1a8 8 0 0 0 4.1 4.1l1-1.4 2.8 1.1v2.1a1.7 1.7 0 0 1-1.8 1.7A11.7 11.7 0 0 1 7.5 9.2 1.7 1.7 0 0 1 9.2 7.4Z"
        stroke="#cbd4cd"
        strokeWidth="1.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="zarsipBadge" x1="14" y1="0" x2="14" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34383d" />
          <stop offset="1" stopColor="#272a2e" />
        </linearGradient>
      </defs>
    </svg>
  )
}
