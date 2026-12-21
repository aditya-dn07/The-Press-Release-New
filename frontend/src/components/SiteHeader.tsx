"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/Button";
import { ChevronDown, CloseIcon, MenuIcon, SearchIcon } from "@/components/icons";
import { useSession } from "@/components/SessionProvider";
import { apiSend } from "@/lib/api";
import { mainNav, publishHref, siteConfig } from "@/lib/config";
import { portals } from "@/lib/portals";
import type { User } from "@/lib/types";

// Site header (PRD 4.8). Desktop (1024 px and up): logo, main nav, search, Log in menu or the
// account menu. Below 1024 px: logo, a search button and a menu button that opens a drawer.
// Menus are disclosure buttons (aria-expanded) holding ordinary links, so mouse, touch and
// keyboard all work the same way.

const isCurrent = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** "Pat Publisher" → "PP"; one word gives one letter. */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** The links an account sees, by role (Dashboard or Shortlist, Admin, Account). */
function accountLinks(user: User) {
  const links: { href: string; label: string }[] = [];
  if (user.role === "PUBLISHER") links.push({ href: "/dashboard", label: "Dashboard" });
  if (user.role === "READER") links.push({ href: "/shortlist", label: "Shortlist" });
  if (user.role === "ADMIN") links.push({ href: "/admin/overview", label: "Admin" });
  links.push({ href: "/account", label: "Account" });
  return links;
}

function useLogOut() {
  const { refresh } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logOut() {
    setBusy(true);
    try {
      await apiSend("POST", "/auth/logout");
    } finally {
      await refresh();
      setBusy(false);
      router.push("/");
      router.refresh();
    }
  }
  return { busy, logOut };
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading } = useSession();
  const [scrolled, setScrolled] = useState(false);
  // Panels remember the page they were opened on, so they close by themselves on navigation.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const [searchOn, setSearchOn] = useState<string | null>(null);
  const drawerOpen = drawerOn === pathname;
  const searchOpen = searchOn === pathname;
  const menuButton = useRef<HTMLButtonElement>(null);
  const searchPanelId = useId();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white transition-shadow duration-200 motion-reduce:transition-none ${
        scrolled ? "border-line shadow-[0_2px_12px_rgba(0,30,80,0.08)]" : "border-line"
      }`}
    >
      <div className="page-container flex items-center gap-4 py-2.5 lg:gap-6">
        <Link
          href="/"
          className="inline-flex min-h-11 shrink-0 items-center"
          aria-label={`${siteConfig.name} home`}
        >
          <Image
            src="/assets/logo-tpr.png"
            alt={siteConfig.name}
            width={2172}
            height={724}
            preload
            className="h-10 w-auto sm:h-11"
            sizes="150px"
          />
        </Link>

        {/* Desktop */}
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex gap-6 text-sm font-semibold">
            {mainNav.map((item) => {
              const current = isCurrent(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={`inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 no-underline hover:text-brand ${
                      current ? "border-brand text-brand" : "border-transparent text-navy"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <SearchForm id="header-search" compact />
          {loading ? (
            <div aria-hidden="true" className="h-11 w-40" />
          ) : user ? (
            <AccountMenu user={user} />
          ) : (
            <>
              <LoginMenu />
              <ButtonLink href={publishHref}>Publish</ButtonLink>
            </>
          )}
        </div>

        {/* Below 1024 px */}
        <div className="ml-auto flex items-center gap-1 lg:hidden">
          <button
            type="button"
            aria-expanded={searchOpen}
            aria-controls={searchPanelId}
            onClick={() => setSearchOn(searchOpen ? null : pathname)}
            className="inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-brand-tint"
          >
            {searchOpen ? <CloseIcon /> : <SearchIcon className="size-6 shrink-0" />}
            <span className="sr-only">{searchOpen ? "Close search" : "Search releases"}</span>
          </button>
          <button
            ref={menuButton}
            type="button"
            aria-expanded={drawerOpen}
            aria-haspopup="dialog"
            onClick={() => setDrawerOn(pathname)}
            className="inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-brand-tint"
          >
            <MenuIcon />
            <span className="sr-only">Menu</span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <div id={searchPanelId} className="border-t border-line bg-surface lg:hidden">
          <div className="page-container py-3">
            <SearchForm id="header-search-mobile" autoFocus />
          </div>
        </div>
      )}

      {drawerOpen && (
        <Drawer
          pathname={pathname}
          user={loading ? null : user}
          onClose={() => {
            setDrawerOn(null);
            menuButton.current?.focus();
          }}
        />
      )}
    </header>
  );
}

/** GET form to the archive (works before JavaScript loads). */
function SearchForm({
  id,
  compact,
  autoFocus,
}: {
  id: string;
  compact?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <form action="/releases" role="search" aria-label="Search releases" className="flex">
      <label htmlFor={id} className="sr-only">
        Search releases
      </label>
      <input
        id={id}
        name="q"
        type="search"
        autoFocus={autoFocus}
        placeholder="Search releases"
        maxLength={200}
        className={`min-h-11 min-w-0 rounded-l-md border border-r-0 border-line bg-white px-3 text-base text-charcoal placeholder:text-muted ${
          compact ? "w-40 text-sm xl:w-56" : "flex-1"
        }`}
      />
      <button
        type="submit"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-md border border-brand bg-brand text-white hover:bg-brand-dark"
      >
        <SearchIcon />
        <span className="sr-only">Search</span>
      </button>
    </form>
  );
}

/**
 * A disclosure menu: the button toggles a panel of links. Escape closes it and returns focus;
 * so does a click outside or moving focus out of it.
 */
function HeaderMenu({
  button,
  label,
  children,
}: {
  button: ReactNode;
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold text-navy hover:bg-brand-tint"
      >
        {button}
        <ChevronDown
          className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute right-0 top-full z-50 mt-2 w-60 rounded-card border border-line bg-white p-2 shadow-[0_8px_24px_rgba(0,30,80,0.12)]"
      >
        {children(() => setOpen(false))}
      </div>
    </div>
  );
}

const menuItemClass =
  "flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm font-semibold text-navy no-underline hover:bg-brand-tint hover:text-brand";

function LoginMenu() {
  return (
    <HeaderMenu label="Log in" button={<span>Log in</span>}>
      {(close) => (
        <ul>
          {(["reader", "publisher"] as const).map((p) => (
            <li key={p}>
              <Link href={portals[p].loginHref} onClick={close} className={menuItemClass}>
                {portals[p].label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </HeaderMenu>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-9 items-center justify-center rounded-full bg-navy text-xs font-bold tracking-wide text-white"
    >
      {initials(name)}
    </span>
  );
}

function AccountMenu({ user }: { user: User }) {
  const pathname = usePathname();
  const { busy, logOut } = useLogOut();
  return (
    <HeaderMenu label="Account menu" button={<Avatar name={user.name} />}>
      {(close) => (
        <>
          <div className="border-b border-line px-3 pb-2 pt-1">
            <p className="truncate text-sm font-semibold text-navy">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <ul className="py-1">
            {accountLinks(user).map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={close}
                  aria-current={isCurrent(pathname, l.href) ? "page" : undefined}
                  className={`${menuItemClass} aria-[current=page]:text-brand`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-1">
            <button type="button" onClick={logOut} disabled={busy} className={menuItemClass}>
              {busy ? "Logging out…" : "Log out"}
            </button>
          </div>
        </>
      )}
    </HeaderMenu>
  );
}

/** Full-height menu below 1024 px: a modal dialog with a focus trap and scroll lock. */
function Drawer({
  pathname,
  user,
  onClose,
}: {
  pathname: string;
  user: User | null;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const { busy, logOut } = useLogOut();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const body = document.body.style;
    const previous = body.overflow;
    body.overflow = "hidden";
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!panel.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      body.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const linkClass = (current: boolean) =>
    `flex min-h-12 items-center rounded-md px-3 text-base font-semibold no-underline ${
      current ? "bg-brand-tint text-brand" : "text-navy hover:bg-brand-tint"
    }`;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div aria-hidden="true" className="absolute inset-0 bg-navy/40" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 id={titleId} className="text-lg">
            Menu
          </h2>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-brand-tint"
          >
            <CloseIcon />
            <span className="sr-only">Close menu</span>
          </button>
        </div>

        <div className="flex-1 space-y-6 px-4 py-5">
          <SearchForm id="drawer-search" />

          <nav aria-label="Main">
            <ul className="space-y-1">
              {mainNav.map((item) => {
                const current = isCurrent(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current ? "page" : undefined}
                      onClick={onClose}
                      className={linkClass(current)}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="border-t border-line pt-5">
            {user ? (
              <>
                <div className="mb-3 flex items-center gap-3 px-3">
                  <Avatar name={user.name} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy">{user.name}</p>
                    <p className="truncate text-sm text-muted">{user.email}</p>
                  </div>
                </div>
                <ul className="space-y-1">
                  {accountLinks(user).map((l) => {
                    const current = isCurrent(pathname, l.href);
                    return (
                      <li key={l.href}>
                        <Link
                          href={l.href}
                          aria-current={current ? "page" : undefined}
                          onClick={onClose}
                          className={linkClass(current)}
                        >
                          {l.label}
                        </Link>
                      </li>
                    );
                  })}
                  <li>
                    <button
                      type="button"
                      onClick={logOut}
                      disabled={busy}
                      className={`${linkClass(false)} w-full text-left`}
                    >
                      {busy ? "Logging out…" : "Log out"}
                    </button>
                  </li>
                </ul>
              </>
            ) : (
              <>
                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-label text-muted">
                  Log in
                </p>
                <ul className="space-y-1">
                  {(["reader", "publisher"] as const).map((p) => (
                    <li key={p}>
                      <Link
                        href={portals[p].loginHref}
                        onClick={onClose}
                        className={linkClass(false)}
                      >
                        {portals[p].label}
                      </Link>
                    </li>
                  ))}
                </ul>
                <ButtonLink href={publishHref} onClick={onClose} className="mt-5 w-full">
                  Publish
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
