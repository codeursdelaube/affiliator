"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatRelative } from "@/lib/format";

export type NotificationItem = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string;
  readAt: string | null;
  createdAt: string;
};

export function NotificationsBellClient({
  items,
  initialUnread,
}: {
  items: NotificationItem[];
  initialUnread: number;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const [readAll, setReadAll] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  async function markAllRead() {
    setUnread(0);
    setReadAll(true);
    await fetch("/api/notifications/read", { method: "POST" }).catch(() => undefined);
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications (${unread} non lues)` : "Notifications"}
        className="relative flex size-10 items-center justify-center rounded-full border-[1.5px] border-line-strong bg-surface text-text transition-colors hover:bg-bg"
      >
        <Bell size={18} strokeWidth={2.1} aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] leading-5 font-extrabold text-gold-deep">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[310px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <strong className="text-sm font-extrabold">Notifications</strong>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-green-dark hover:underline"
              >
                <CheckCheck size={14} aria-hidden="true" />
                Tout lire
              </button>
            ) : null}
          </div>

          {items.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-xs text-muted">Aucune notification pour le moment.</p>
          ) : (
            <ul className="m-0 max-h-[340px] list-none divide-y divide-divider overflow-y-auto p-0">
              {items.map((item) => {
                const isUnread = !readAll && !item.readAt;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        setOpen(false);
                        if (unread > 0) void markAllRead();
                      }}
                      className={`block px-4 py-3 no-underline transition-colors hover:bg-bg ${
                        isUnread ? "bg-wa-tint" : "bg-surface"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <strong className="text-[13px] leading-snug text-text">{item.title}</strong>
                        {isUnread ? <span className="mt-1 size-2 flex-none rounded-full bg-gold" /> : null}
                      </div>
                      <p className="m-0 mt-0.5 text-xs leading-snug text-text-2">{item.body}</p>
                      <span className="mt-1 block text-[11px] text-muted">
                        {formatRelative(new Date(item.createdAt))}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
