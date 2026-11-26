import type { ComponentProps, ReactNode } from "react";

const control =
  "block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-600 disabled:bg-slate-50";

type FieldShellProps = { id: string; label: string; error?: string; hint?: ReactNode; children: ReactNode };

/** Label, control, hint and error, wired together with aria-describedby. */
function FieldShell({ id, label, error, hint, children }: FieldShellProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

const border = (error?: string) => (error ? "border-red-400" : "border-slate-300");

type Common = { id: string; label: string; error?: string; hint?: ReactNode };

export function TextField({ id, label, error, hint, className = "", ...rest }: Common & ComponentProps<"input">) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} ${border(error)} ${className}`}
        {...rest}
      />
    </FieldShell>
  );
}

export function TextAreaField({ id, label, error, hint, className = "", ...rest }: Common & ComponentProps<"textarea">) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <textarea
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} ${border(error)} ${className}`}
        {...rest}
      />
    </FieldShell>
  );
}

export function SelectField({ id, label, error, hint, className = "", children, ...rest }: Common & ComponentProps<"select">) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <select
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} ${border(error)} ${className}`}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
}
