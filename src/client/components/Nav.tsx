import { Link } from "@tanstack/react-router";

const LINKS = [
  { to: "/", label: "Goals", exact: true },
  { to: "/initiatives", label: "Initiatives", exact: false },
  { to: "/briefs", label: "Briefs", exact: false },
  { to: "/team", label: "Team", exact: false },
] as const;

export function Nav() {
  return (
    <nav className="flex min-w-0 items-center gap-3 overflow-x-auto text-sm">
      {LINKS.map((link) => (
        <Link
          key={link.to}
          to={link.to}
          activeOptions={{ exact: link.exact }}
          className="shrink-0 text-muted-foreground transition-colors hover:text-foreground data-[status=active]:font-medium data-[status=active]:text-foreground"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
