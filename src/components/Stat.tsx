export function Stat({
  label,
  value,
  hint,
  trend,
  accent = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  trend?: { value: string; direction: "up" | "down" | "flat" };
  accent?: "neutral" | "melon" | "rind";
}) {
  const accentClass =
    accent === "melon"
      ? "text-melon-600"
      : accent === "rind"
        ? "text-rind-600"
        : "text-seed-900";

  return (
    <div className="rounded-2xl border border-seed-200 bg-white p-5 shadow-card">
      <div className="text-[16.5px] font-medium uppercase tracking-wider text-seed-500">
        {label}
      </div>
      <div className={`mt-2 text-3xl font-semibold tracking-tight ${accentClass}`}>
        {value}
      </div>
      <div className="mt-2 flex items-center gap-2 text-[17.5px] text-seed-500">
        {trend && (
          <span
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[16.5px] font-medium ${
              trend.direction === "up"
                ? "bg-rind-50 text-rind-700"
                : trend.direction === "down"
                  ? "bg-melon-50 text-melon-700"
                  : "bg-seed-100 text-seed-700"
            }`}
          >
            {trend.direction === "up" ? "↑" : trend.direction === "down" ? "↓" : "→"} {trend.value}
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
}
