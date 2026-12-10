import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

interface FieldProps {
  label: ReactNode;
  required?: boolean;
  error?: string;
  help?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}

export function Field({ label, required, error, help, children, htmlFor, className }: FieldProps) {
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="req" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? <FieldError message={error} /> : help ? <div className="field-help">{help}</div> : null}
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="field-error" role="alert">
      <CircleAlert />
      <span>{message}</span>
    </div>
  );
}
