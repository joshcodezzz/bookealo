import type { NavIcon } from "@/lib/nav";

const PATHS: Record<NavIcon, React.ReactNode> = {
  home: <path d="M4 11.2 12 4l8 7.2V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.2H9v5.2H5.500A1.5 1.5 0 0 1 4 19z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.4" />
      <path d="m15.8 15.8 4.4 4.4" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.500v4M15.5 3.500v4" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.500V12l3 2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M3 19.500c.4-3.5 2.7-5.5 6-5.500s5.6 2 6 5.500M15.5 5.300a3.5 3.5 0 0 1 0 6.400M17.5 14.500c2 .7 3.2 2.4 3.5 5" />
    </>
  ),
  chat: <path d="M4 6.500A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.500v7a2.5 2.5 0 0 1-2.5 2.500H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.500z" />,
  chart: <path d="M5 20v-6M12 20V5M19 20v-9" />,
  shield: <path d="M12 3.5 19 6v5.500c0 4.3-2.8 7.4-7 9-4.2-1.6-7-4.7-7-9V6z" />,
  user: (
    <>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20c.5-4 3.3-6 7.5-6s7 2 7.5 6" />
    </>
  ),
};

export function NavGlyph({ name, className = "" }: { name: NavIcon; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {PATHS[name]}
    </svg>
  );
}
