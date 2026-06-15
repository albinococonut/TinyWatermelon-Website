import { PageHeader } from "@/components/PageHeader";
import { getDb } from "@/lib/db";
import { fmtTime, fmtMonthDay } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function MessagesPage() {
  const db = getDb();
  const threads = [...db.smsThreads].sort((a, b) =>
    b.lastUpdatedAt.localeCompare(a.lastUpdatedAt),
  );

  return (
    <div>
      <PageHeader
        eyebrow="Conversations"
        title="Family Messages"
        subtitle="Two-way SMS for family offers, reschedules, and reminders. Twilio delivery mocked in demo mode."
      />

      <div className="px-5 py-6 md:px-10 md:py-8">
        {threads.length === 0 && (
          <div className="rounded-2xl border border-dashed border-seed-200 bg-white p-10 text-center text-seed-500">
            No messages yet.
          </div>
        )}
        <div className="space-y-4">
          {threads.map((t) => {
            const child = db.children.find((c) => c.id === t.childId)!;
            const status = t.status;
            return (
              <article
                key={t.id}
                className="rounded-2xl border border-seed-200 bg-white shadow-card"
              >
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-seed-100 px-5 py-4">
                  <div>
                    <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
                      {child.parentName} · {child.parentPhone}
                    </div>
                    <h3 className="mt-0.5 text-[19px] font-semibold text-seed-900">
                      {t.topic}
                    </h3>
                    <div className="mt-0.5 text-[17px] text-seed-500">
                      About {child.firstName} {child.lastName[0]}.
                    </div>
                  </div>
                  <ThreadStatus status={status} />
                </header>
                <ul className="space-y-3 px-5 py-4">
                  {t.messages.map((m) => {
                    const outbound = m.direction === "outbound";
                    return (
                      <li
                        key={m.id}
                        className={`flex ${outbound ? "justify-end" : "justify-start"}`}
                      >
                        <div className="max-w-[80%]">
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-[18px] leading-snug shadow-sm ${
                              outbound
                                ? "rounded-br-md bg-seed-900 text-white"
                                : "rounded-bl-md bg-melon-50 text-seed-900 ring-1 ring-melon-100"
                            }`}
                          >
                            {m.body}
                          </div>
                          <div
                            className={`mt-1 text-[15px] ${outbound ? "text-right text-seed-400" : "text-seed-400"}`}
                          >
                            {outbound ? "Watermelon" : child.parentName.split(" ")[0]} ·{" "}
                            {fmtMonthDay(m.sentAt)} {fmtTime(m.sentAt)}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ThreadStatus({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    awaiting_reply: { label: "Awaiting reply", cls: "bg-amber-50 text-amber-700" },
    accepted: { label: "Accepted ✓", cls: "bg-rind-50 text-rind-700" },
    declined: { label: "Declined", cls: "bg-seed-100 text-seed-700" },
    resolved: { label: "Resolved", cls: "bg-rind-50 text-rind-700" },
  };
  const s = map[status] ?? { label: status, cls: "bg-seed-100 text-seed-700" };
  return (
    <span className={`rounded-md px-2 py-1 text-[15.5px] font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}
