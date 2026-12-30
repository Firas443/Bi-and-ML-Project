/** The dashboard's mark: a cross with a leaf. */
export default function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
        <defs>
          <linearGradient id="brand-cross" x2="1" y2="1">
            <stop stopColor="#5fdca6" />
            <stop offset="1" stopColor="#0b6b43" />
          </linearGradient>
        </defs>
        <path
          fill="url(#brand-cross)"
          d="M15 3h8a2 2 0 0 1 2 2v8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h8V5a2 2 0 0 1 2-2z"
        />
        <path fill="#021c14" d="M39 11c1 13-4 22-15 22-3 0-5-1-6-2 1-11 9-18 21-20z" />
        <path fill="#9ddb8a" d="M37.500 13C38 23.500 33.500 31 24.500 31.300c-2 0-3.500-.4-4.500-1C21 21 27.500 15 37.500 13z" />
        <path stroke="#021c14" strokeWidth="1" fill="none" d="M18 34c3-6 8-11 14-15" />
      </svg>
      <span>
        HealthRetail <span>Intelligence</span>
      </span>
    </span>
  );
}
