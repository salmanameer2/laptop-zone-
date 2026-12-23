/**
 * Label + control + error/hint wrapper for admin form fields.
 * Pass the same `htmlFor` as the input id so labels stay accessible.
 */
export default function FormField({
  label,
  htmlFor,
  required = false,
  optional = false,
  error,
  hint,
  children,
  className = "",
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="field-label">
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        )}
        {optional && (
          <span className="ml-1 font-normal text-ink-400">(optional)</span>
        )}
      </label>

      {children}

      {error ? (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="mt-1.5 text-[11px] font-medium text-danger"
        >
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[11px] leading-snug text-ink-500">{hint}</p>
      )}
    </div>
  );
}
