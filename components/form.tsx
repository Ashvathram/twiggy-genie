"use client";

import { startTransition } from "react";

// React empties a form after it is sent. Sending it ourselves keeps what the
// user typed, so a mistake in one box doesn't cost them the rest.
export function sendWithoutClearing(action: (form: FormData) => void) {
  return (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };
}

export function Field({
  label,
  name,
  errors,
  children,
}: {
  label: string;
  name: string;
  errors?: string[];
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium text-muted">
        {label}
      </label>
      {children}
      <FieldError errors={errors} />
    </div>
  );
}

export function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <p role="alert" className="mt-1 text-sm font-medium text-warning">
      {errors[0]}
    </p>
  );
}

export function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: React.ReactNode;
}) {
  return (
    <button disabled={pending} className="button">
      {children}
    </button>
  );
}
