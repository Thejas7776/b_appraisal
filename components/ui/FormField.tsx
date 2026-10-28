
import type { InputHTMLAttributes, ReactNode } from "react";

type FormFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  children?: ReactNode;
};

export default function FormField({
  label,
  id,
  error,
  hint,
  children,
  className = "",
  ...inputProps
}: FormFieldProps) {
  const fieldId = id ?? inputProps.name;

  return (
    <div className="space-y-2">
      <label
        htmlFor={fieldId}
        className="block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      {children ?? (
        <input
          {...inputProps}
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined
          }
          className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100 ${
            error ? "border-red-500" : "border-slate-300"
          } ${className}`}
        />
      )}

      {hint && !error && (
        <p id={`${fieldId}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      )}

      {error && (
        <p id={`${fieldId}-error`} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
