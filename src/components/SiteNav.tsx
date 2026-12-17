import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { clubPlanningEnabled } from "@/features/club-planning/config";
import { Menu, X, ArrowRight, ChevronDown, UserRound } from "lucide-react";

/**
 * Huvudnavigationen är grupperad i fyra produktområden plus kontoytan, så att
 * menyn förblir liten även när produkten växer:
 *   Tävlingar · Banor · Träning · Kunskap · Mitt AgilityManager
 */
type NavGroup = {
  label: string;
  to: string;
  links: { to: string; label: string; text?: string }[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Tävlingar",
    to: "/tavlingar",
    links: [
      { to: "/tavlingar", label: "Tävlingskalender", text: "Svenska agility- och hooperstävlingar" },
      { to: "/tavlingar/favoriter", label: "Favoriter", text: "Tävlingarna du sparat" },
      { to: "/klubbar", label: "Klubbar", text: "Alla klubbar som arrangerar tävlingar, län för län" },
      { to: "/resultat", label: "Resultat & meriter", text: "Logga lopp och följ vägen till nästa klass" },
    ],
  },
  {
    label: "Banor",
    to: "/banplanerare",
    links: [
      { to: "/banplanerare", label: "Banplanerare", text: "Rita i meterskala — gratis, utan konto" },
      { to: "/banor", label: "Banbibliotek", text: "Färdiga banor att utgå från" },
      { to: "/delade-banor", label: "Delade banor", text: "Banor som delats med länk" },
    ],
  },
  {
    label: "Träning",
    to: "/traning",
    links: [
      { to: "/traning", label: "Min träning", text: "Planera pass och följ historiken" },
      ...(clubPlanningEnabled ? [{ to: "/klubbplanering", label: "Klubbplanering", text: "Hallar, ytor och klubbens träningspass" }] : []),
      { to: "/instruktor", label: "Instruktör", text: "Grupper, uppgifter och feedback" },
      { to: "/elev", label: "Elev", text: "Dina uppgifter från instruktören" },
    ],
  },
  {
    label: "Kunskap",
    to: "/blogg",
    links: [
      { to: "/blogg", label: "Blogg & guider", text: "Bandesign, regler och träningsupplägg" },
      { to: "/funktioner", label: "Funktioner", text: "Allt AgilityManager gör" },
      { to: "/priser", label: "Priser", text: "Banplaneraren är gratis" },
      { to: "/jamfor-hundforsakring", label: "Hundförsäkring", text: "Jämför försäkringar för din hund" },
    ],
  },
];

const ACCOUNT_LINK = { to: "/mitt-agilitymanager", label: "Mitt AgilityManager" };

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className={`am-brand ${dark ? "text-paper" : "text-ink"}`} aria-label="AgilityManager – startsida">
      <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <circle cx="18" cy="18" r="16" stroke="currentColor" strokeWidth="2.2" />
        <path d="M12 22C12 16.5 15 12 19.5 12C22.5 12 24.5 14 24.5 16.8C24.5 19.5 22 21.5 18.5 21.5C16.2 21.5 14.8 20.2 14.8 18.4C14.8 16.6 16.2 15.4 18 15.4C19.8 15.4 21 16.8 21 18.8C21 21.5 22.8 23.2 25 23.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span>agilitymanager</span>
    </Link>
  );
}

function DesktopGroup({ group, active }: { group: NavGroup; active: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const hoverOpened = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={() => { hoverOpened.current = true; setOpen(true); }}
      onMouseLeave={() => { hoverOpened.current = false; if (!ref.current?.contains(document.activeElement)) setOpen(false); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    >
      <button
        ref={trigger}
        type="button"
        aria-controls={menuId}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => { if (hoverOpened.current) { setOpen(true); hoverOpened.current = false; } else setOpen(v => !v); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); requestAnimationFrame(() => ref.current?.querySelector('a')?.focus()); }
        }}
        className={`am-nav-link ${active ? "is-active" : ""}`}
      >
        {group.label}
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div className="absolute left-0 top-full w-[19rem] pt-2">
          <ul id={menuId} className="am-nav-dropdown">
            {group.links.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3.5 py-2.5 transition-colors hover:bg-ink/5"
                >
                  <span className="block text-sm font-bold text-ink">{l.label}</span>
                  {l.text ? <span className="block text-xs text-ink/75">{l.text}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

// Före React behöver även den smala menyn vanliga länkar utan menyknappar.
export function EntryNav() {
  return (
    <nav id="entry-nav" aria-label="Huvudmeny" className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-4 px-4 py-2">
      <Logo />
      {NAV_GROUPS.map(({ to, links }) => (
        <Link key={to} to={to} className="am-nav-link">{links[0].label}</Link>
      ))}
    </nav>
  );
}

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const mobileMenu = useRef<HTMLDivElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  // Stäng mobilmenyn vid navigation — state-justering under render
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const focusable = () => Array.from(mobileMenu.current?.querySelectorAll<HTMLElement>('a[href], button') || []);
    focusable()[1]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        mobileTrigger.current?.focus();
      }
      if (event.key === 'Tab') {
        const items = focusable();
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isGroupActive = (g: NavGroup) =>
    g.links.some((l) => location.pathname === l.to || location.pathname.startsWith(`${l.to}/`));

  return (
    <>
      <a href="#innehall" className="am-skip-link" onClick={(event) => {
        const content = document.querySelector<HTMLElement>("main") ?? document.querySelector<HTMLElement>("h1");
        if (content) { event.preventDefault(); content.setAttribute("tabindex", "-1"); content.focus(); }
      }}>Hoppa till innehållet</a>
      <header className="fixed inset-x-0 top-0 z-50 transition-all duration-300">
        <div
          className={`border-b transition-all duration-300 ${
            scrolled
              ? "border-ink/10 bg-paper backdrop-blur-md"
              : "border-ink/10 bg-paper"
          }`}
        >
          <div className="am-topbar mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Huvudmeny">
            {NAV_GROUPS.map((g) => (
              <DesktopGroup key={g.label} group={g} active={isGroupActive(g)} />
            ))}
            <NavLink to="/priser" className={({ isActive }) => `am-nav-link ${isActive ? "is-active" : ""}`}>Gratis</NavLink>
            <NavLink
              to={ACCOUNT_LINK.to}
              className={({ isActive }) =>
                `am-account-link ml-3 ${isActive ? "is-active" : ""}`
              }
            >
              <UserRound className="h-4 w-4" aria-hidden /> Min översikt
            </NavLink>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to="/banplanerare"
              className="am-nav-cta hidden sm:inline-flex"
            >
              Rita gratis <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              ref={mobileTrigger}
              onClick={() => setOpen(true)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-ink/15 bg-white lg:hidden"
              aria-label="Öppna meny"
              aria-expanded={open}
              aria-controls="mobile-site-menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
        </div>
      </header>

      {/* Mobil fullskärmsmeny — grupperad, ett fåtal huvudval */}
      <div
        ref={mobileMenu}
        id="mobile-site-menu"
        className={`fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-ink text-paper transition-all duration-500 lg:hidden ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Meny"
        inert={!open}
        aria-hidden={!open}
      >
        <div className="am-topbar flex shrink-0 items-center justify-between px-4 sm:px-6">
          <Logo dark />
          <button
            onClick={() => setOpen(false)}
            className="grid h-11 w-11 place-items-center rounded-full border-2 border-paper/40"
            aria-label="Stäng meny"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-6 px-6 pb-8 pt-2" aria-label="Mobilmeny">
          <NavLink
            to="/"
            onClick={() => setOpen(false)}
            className="border-b border-paper/10 pb-2 font-display text-3xl tracking-[0.04em] text-paper"
          >
            Hem
          </NavLink>
          {NAV_GROUPS.map((g) => (
            <div key={g.label}>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-tang">{g.label}</p>
              <ul className="mt-2 space-y-1">
                {g.links.map((l) => (
                  <li key={l.to}>
                    <NavLink
                      to={l.to}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `block border-b border-paper/10 py-2 text-xl font-semibold ${
                          isActive ? "text-tang" : "text-paper/90"
                        }`
                      }
                    >
                      {l.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <NavLink
            to={ACCOUNT_LINK.to}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 border-b border-paper/10 pb-2 font-display text-3xl tracking-[0.04em] text-paper"
          >
            <UserRound className="h-6 w-6" aria-hidden /> Mitt AgilityManager
          </NavLink>
        </nav>
        <div className="px-6 pb-10">
          <Link
            to="/banplanerare"
            className="pressable pressable-light shadow-hard-paper flex items-center justify-center gap-2 rounded-full bg-tang px-6 py-4 text-lg font-bold text-ink"
          >
            Öppna banplaneraren — gratis <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </>
  );
}
