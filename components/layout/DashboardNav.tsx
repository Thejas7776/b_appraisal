
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavItem = {
  label: string;
  href: string;
};

type DashboardNavProps = {
  items: NavItem[];
  showTicketBadge?: boolean;
};

type NotificationResponse = {
  openCount: number;
};

export default function DashboardNav({
  items,
  showTicketBadge = false,
}: DashboardNavProps) {
  const pathname = usePathname();
  const [openTicketCount, setOpenTicketCount] = useState(0);

  useEffect(() => {
    if (!showTicketBadge) return;

    let mounted = true;
    let requestInProgress = false;

    async function refreshTicketCount() {
      if (requestInProgress) return;
      requestInProgress = true;

      try {
        const response = await fetch("/api/admin/tech-support/notifications", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = (await response.json()) as NotificationResponse;
        if (mounted && Number.isFinite(data.openCount)) {
          setOpenTicketCount(data.openCount);
        }
      } catch {
        // The next poll will refresh the badge if this request fails.
      } finally {
        requestInProgress = false;
      }
    }

    void refreshTicketCount();
    const interval = window.setInterval(() => {
      void refreshTicketCount();
    }, 15000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [showTicketBadge]);

  return (
    <nav
      aria-label="Dashboard navigation"
      className="border-b border-slate-200 bg-white"
    >
      <div className="flex gap-2 overflow-x-auto px-4 py-3 sm:flex-wrap sm:px-6">
        {items.map((item) => {
          const active = pathname === item.href;
          const showCount =
            showTicketBadge &&
            item.href === "/admin/tech-support" &&
            openTicketCount > 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={
                showCount
                  ? `${item.label}, ${openTicketCount} pending tickets`
                  : item.label
              }
              className={`min-h-11 shrink-0 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                active
                  ? "bg-blue-950 text-white"
                  : "text-slate-600 hover:bg-blue-50 hover:text-blue-950"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {item.label}
                {showCount && (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold leading-none text-white">
                    {openTicketCount > 99 ? "99+" : openTicketCount}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
