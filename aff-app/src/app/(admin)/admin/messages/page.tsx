import type { Metadata } from "next";
import { formatDate, formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { getContactMessages } from "@/server/admin/queries";
import { closeContactAction } from "../actions";
import { AdminForm } from "../AdminForm";
import { PageTitle, Pill } from "../AdminUi";

export const metadata: Metadata = { title: "Messages" };

const m = t.admin.messages;
const topics = t.contact.topics as Record<string, string>;

/** Lien de réponse : email ⇒ mailto, numéro E.164 ⇒ WhatsApp. */
function replyHref(contact: string): string | null {
  if (contact.includes("@")) return `mailto:${contact}`;
  if (/^\+\d{8,15}$/.test(contact)) return `https://wa.me/${contact.slice(1)}`;
  return null;
}

/** Messages de la page Contact : à traiter, puis traités. */
export default async function AdminMessagesPage() {
  await requireRole("ADMIN");
  const { open, done } = await getContactMessages();
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={m.title} intro={m.intro} />
      {open.length === 0 ? (
        <p className="m-0 text-sm text-text-2">{m.openNone}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {open.map((msg) => {
            const href = replyHref(msg.contact);
            return (
              <li key={msg.id} className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 md:flex-row">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[16px]">{msg.name}</strong>
                    <Pill tone="soft">{topics[msg.topic] ?? msg.topic}</Pill>
                  </div>
                  <span className="break-all text-text-2">{msg.contact}</span>
                  <p className="m-0 whitespace-pre-line">{msg.message}</p>
                  <span className="text-xs text-muted">{m.received(formatDateTime(msg.createdAt))}</span>
                </div>
                <div className="flex flex-col gap-2 md:w-[240px]">
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold">
                      {m.reply}
                    </a>
                  ) : null}
                  <AdminForm action={closeContactAction} fields={{ messageId: msg.id }} label={m.done} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <section aria-labelledby="done-title" className="flex flex-col gap-3">
        <h2 id="done-title" className="m-0 text-[19px] font-extrabold">
          {m.doneTitle}
        </h2>
        {done.length === 0 ? (
          <p className="m-0 text-sm text-text-2">{t.admin.common.empty}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {done.map((msg) => (
              <li key={msg.id} className="flex flex-wrap gap-x-3 gap-y-1 rounded-2xl border border-line bg-surface p-3.5 text-sm">
                <strong>{msg.name}</strong>
                <span className="text-text-2">{topics[msg.topic] ?? msg.topic}</span>
                <span className="min-w-0 flex-1 truncate text-muted">{msg.message}</span>
                {msg.handledAt ? <span className="text-xs text-muted">{formatDate(msg.handledAt)}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
