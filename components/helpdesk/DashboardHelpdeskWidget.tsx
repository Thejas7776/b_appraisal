"use client";

import { useState } from "react";
import HelpdeskChat from "@/components/helpdesk/HelpdeskChat";

type DashboardRole = "admin" | "hr" | "manager" | "employee";

export default function DashboardHelpdeskWidget({
  role,
}: {
  role: DashboardRole;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <section
          id="dashboard-helpdesk-chat"
          aria-label="Helpdesk chat"
          className="mb-3 max-h-[calc(100dvh-6rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex justify-end px-3 pt-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Helpdesk chat"
              className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <HelpdeskChat role={role} />
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="dashboard-helpdesk-chat"
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-teal-800"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
        >
          <path
            d="M7 18.5 3.5 20l1.1-3.4A8.5 8.5 0 1 1 7 18.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 10h8M8 13.5h5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        {open ? "Close Helpdesk" : "Helpdesk"}
      </button>
    </div>
  );
}
