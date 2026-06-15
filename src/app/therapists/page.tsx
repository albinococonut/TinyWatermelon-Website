import { PageHeader } from "@/components/PageHeader";
import { Avatar } from "@/components/Avatar";
import { AddTherapistButton } from "@/components/AddTherapistButton";
import { getDb } from "@/lib/db";
import { computeTherapistUtilization } from "@/lib/metrics";
import { DisciplineLabel } from "@/lib/models";

export const dynamic = "force-dynamic";

export default function TherapistsPage() {
  const db = getDb();
  const util = computeTherapistUtilization();

  return (
    <div>
      <PageHeader
        eyebrow="Providers"
        title="Providers"
        subtitle={`${db.therapists.length} active — OT, SLP, PT, and Music Therapy. Daily start: 4761 Cass St, San Diego.`}
        right={<AddTherapistButton />}
      />

      <div className="px-5 py-6 md:px-10 md:py-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {db.therapists.map((t) => {
            const u = util.find((x) => x.therapistId === t.id)!;
            return (
              <article
                key={t.id}
                className="rounded-2xl border border-seed-200 bg-white p-5 shadow-card"
              >
                <div className="flex items-start gap-3">
                  <Avatar name={t.name} hue={t.avatarHue} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[19px] font-semibold text-seed-900">
                      {t.name}
                    </div>
                    <div className="text-[17px] text-seed-500">{t.credentials}</div>
                    <div className="mt-0.5 text-[17px] text-seed-600">
                      {t.title}
                    </div>
                  </div>
                  <span className="rounded-md bg-seed-100 px-2 py-0.5 text-[15.5px] font-semibold uppercase tracking-wider text-seed-700">
                    {DisciplineLabel[t.discipline].split(" ")[0]}
                  </span>
                </div>

                {t.bilingual && (
                  <div className="mt-3 inline-flex items-center gap-1 rounded-md bg-melon-50 px-2 py-0.5 text-[15.5px] font-semibold text-melon-700">
                    Bilingual (EN/ES)
                  </div>
                )}

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <Mini label="Completed" value={`${u.completedHours}h`} />
                  <Mini label="Scheduled" value={`${u.scheduledHours}h`} />
                  <Mini label="Target" value={`${u.targetHours}h`} />
                </div>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[15.5px]">
                    <span className="text-seed-500">Weekly utilization</span>
                    <span className="font-semibold text-seed-700">{u.pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-seed-100">
                    <div
                      className={`h-full rounded-full ${u.pct >= 85 ? "bg-rind-500" : u.pct >= 60 ? "bg-melon-300" : "bg-melon-500"}`}
                      style={{ width: `${Math.min(100, u.pct)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 border-t border-seed-100 pt-3 text-[16.5px] text-seed-500">
                  <div className="flex items-center gap-1">
                    <PinIcon /> Day starts at school base
                  </div>
                  <div className="mt-0.5 text-seed-600">
                    {t.startAddress.street}, {t.startAddress.city}
                  </div>
                  <div className="mt-2 text-seed-500">
                    Buffer: {t.bufferMinutes} min between sessions
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-seed-50 px-3 py-2 text-center">
      <div className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
        {label}
      </div>
      <div className="mt-0.5 text-base font-semibold text-seed-900 tabular-nums">
        {value}
      </div>
    </div>
  );
}

function PinIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}
