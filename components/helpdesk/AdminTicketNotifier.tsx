"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type NewTicketNotice = {
  id: string;
  ticket_number: number | string;
  subject: string;
};

type NotificationResponse = {
  ticket: NewTicketNotice | null;
};

function playNotificationSound() {
  try {
    const audio = new window.AudioContext();
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, audio.currentTime);
    volume.gain.setValueAtTime(0.08, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);

    oscillator.connect(volume);
    volume.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.35);
    oscillator.addEventListener(
      "ended",
      () => void audio.close(),
      { once: true },
    );
  } catch {
    // The on-screen alert still works if browser audio is unavailable.
  }
}

export default function AdminTicketNotifier() {
  const lastTicketId = useRef<string | null | undefined>(undefined);
  const polling = useRef(false);
  const [notice, setNotice] = useState<NewTicketNotice | null>(null);

  useEffect(() => {
    let mounted = true;

    async function checkForNewTicket() {
      if (polling.current) return;
      polling.current = true;

      try {
        const response = await fetch("/api/admin/tech-support/notifications", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = (await response.json()) as NotificationResponse;
        if (!mounted) return;

        const ticket = data.ticket;

        if (lastTicketId.current === undefined) {
          lastTicketId.current = ticket?.id ?? null;
          return;
        }

        if (ticket && ticket.id !== lastTicketId.current) {
          lastTicketId.current = ticket.id;
          setNotice(ticket);
          playNotificationSound();
          return;
        }

        if (!ticket) {
          lastTicketId.current = null;
        }
      } catch {
        // A failed poll is retried on the next interval.
      } finally {
        polling.current = false;
      }
    }

    void checkForNewTicket();
    const interval = window.setInterval(() => {
      void checkForNewTicket();
    }, 15000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;

    const timeout = window.setTimeout(() => setNotice(null), 12000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  if (!notice) return null;

  return (
    <aside
      role="status"
      aria-live="assertive"
      className="fixed bottom-4 left-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-blue-200 bg-white p-4 shadow-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-950">
            New Helpdesk ticket #{notice.ticket_number}
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">
            {notice.subject}
          </p>
          <Link
            href="/admin/tech-support"
            onClick={() => setNotice(null)}
            className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:underline"
          >
            View ticket
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setNotice(null)}
          aria-label="Dismiss new ticket notification"
          className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          ×
        </button>
      </div>
    </aside>
  );
}
