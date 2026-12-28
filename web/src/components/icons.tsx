const P: Record<string, React.ReactNode> = {
  home: <path d="M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10" />,
  coins: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
    </>
  ),
  sprout: <path d="M12 21v-9m0 0C12 7 8.5 4 4 4c0 4.5 3.5 8 8 8Zm0 0c0-4 3-7 8-7 0 4.2-3.3 7-8 7Z" />,
  star: <path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Z" />,
  shield: <path d="M12 3 4 6v6c0 4.4 3.4 8.3 8 9 4.6-.7 8-4.6 8-9V6l-8-3Zm-3.5 9 2.5 2.5L16 9.5" />,
  gift: <path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3.5 7 7 12 7Zm0 0s1.5-4 4-3.5S17 7 12 7Z" />,
  download: <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />,
  diamond: <path d="M12 2 22 12 12 22 2 12Zm0 5 5 5-5 5-5-5Z" />,
  chart: <path d="M4 20V10m6 10V4m6 16v-7m6 7H2" />,
  trend: <path d="M3 17 9 11l4 4 8-8m0 0h-5m5 0v5" />,
  bars: <path d="M3 15h8l-1.5-4h-5Zm10 0h8l-1.5-4h-5ZM8 10h8l-1.5-4h-5ZM2 19h20" />,
  clock: <path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
  users: <path d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8" />,
  wallet: <path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 0 2-3h12M16 13.5h2" />,
  docs: <path d="M14 3H6v18h12V7l-4-4Zm0 0v4h4M9 13h6m-6 4h6" />,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  external: <path d="M14 4h6v6m0-6-9 9M18 14v6H4V6h6" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  vote: <path d="M4 14h16v6H4zM8 14V9l4-5 4 5v5M10 10h4" />,
  copy: <path d="M9 9h11v11H9zM5 15H4V4h11v1" />,
};

export function Icon({ name, size = 20, className = "" }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {P[name]}
    </svg>
  );
}

/** Gold line icon in a thin gold ring, as in the stat tiles. */
export function RingIcon({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full border border-gold/45 text-gold" style={{ width: size, height: size }}>
      <Icon name={name} size={Math.round(size * 0.48)} />
    </span>
  );
}
