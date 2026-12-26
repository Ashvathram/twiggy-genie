// A white card on the mango band. Forms and the menu are drawn on one.
export function Slip({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-slip px-6 py-7 shadow-card sm:px-9 sm:py-9">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          {title}
        </h1>
        {note && <p className="text-sm text-muted">{note}</p>}
      </header>
      {children}
    </section>
  );
}
