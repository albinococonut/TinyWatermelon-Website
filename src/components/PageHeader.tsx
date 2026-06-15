export function PageHeader({
  eyebrow,
  title,
  subtitle,
  right,
}: {
  eyebrow?: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-seed-200 bg-white px-5 py-6 md:px-10 md:py-8">
      <div>
        {eyebrow && (
          <div className="mb-1 text-[15.5px] font-semibold uppercase tracking-[0.14em] text-melon-600">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-[34px] font-medium leading-[1.05] tracking-tight text-seed-900 md:text-[42px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-2xl text-sm text-seed-500 md:text-[19px]">
            {subtitle}
          </p>
        )}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </header>
  );
}
