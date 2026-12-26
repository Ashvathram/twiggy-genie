// A sheet from the bill book. Forms, carts and orders are all drawn on one.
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
    <section className="torn-edge bg-slip px-6 pt-6 sm:px-9 sm:pt-8">
      <header className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {note && <p className="text-sm text-muted">{note}</p>}
      </header>
      {children}
    </section>
  );
}
