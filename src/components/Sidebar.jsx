"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

const navigationItems = [
  { label: "Dashboard", href: "/" },
  { label: "Budget", href: "/budget" },
  { label: "Income", href: "/income" },
  { label: "Goals", href: "/goals" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="w-full shrink-0 border-b border-[#eadde2] bg-white md:min-h-screen md:w-60 md:border-b-0 md:border-r">
      <div className="flex items-center justify-between px-5 py-4 md:px-6 md:pb-8 md:pt-7">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-burgundy text-sm font-bold tracking-wide text-white shadow-sm">
            PP
          </div>

          <div>
            <p className="text-xl font-bold tracking-tight text-burgundy">
              PesaPilot
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted">
              Personal finance
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-label={
            menuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#eadde2] text-xl text-burgundy hover:bg-blush md:hidden"
        >
          {menuOpen ? "×" : "☰"}
        </button>

        <span className="hidden rounded-full bg-blush px-3 py-1 text-xs font-semibold text-burgundy md:inline-flex">
          Beta
        </span>
      </div>

      <nav
        aria-label="Main navigation"
        className={`${menuOpen ? "block" : "hidden"} px-3 pb-4 md:block md:px-4`}
      >
        <p className="hidden px-3 pb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-muted md:block">
          Workspace
        </p>

        <ul className="flex flex-col gap-1.5">
          {navigationItems.map((item) => {
            const isActive = pathname === item.href;

            return (
              <li key={item.label}>
                <a
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-burgundy text-white shadow-sm"
                      : "text-muted hover:bg-blush hover:text-burgundy"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isActive ? "bg-white" : "bg-[#d9c8cf]"
                    }`}
                  />
                  <span>{item.label}</span>
                </a>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="mt-4 w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-muted transition-colors hover:bg-blush hover:text-burgundy disabled:opacity-60"
        >
          {loggingOut ? "Logging out..." : "Log out"}
        </button>
      </nav>

      <div className="hidden px-6 pb-6 md:block">
        <div className="rounded-2xl bg-[#faf3f5] p-4">
          <p className="text-sm font-semibold text-burgundy">
            Small steps add up
          </p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Give every shilling a purpose.
          </p>
        </div>
      </div>
    </aside>
  );
}