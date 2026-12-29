import React from 'react';

interface FieldProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
}

/** A labelled input. The label wraps the control, so no ids are needed. */
export function Field({ label, hint, children }: FieldProps): React.JSX.Element {
  return (
    <label className="field-group">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

type TextFieldProps = Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> & {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
};

export function TextField({ label, hint, onChange, ...input }: TextFieldProps): React.JSX.Element {
  return (
    <Field label={label} hint={hint}>
      <input className="glass-input" onChange={event => onChange(event.target.value)} {...input} />
    </Field>
  );
}

type TextAreaFieldProps = Omit<React.ComponentProps<'textarea'>, 'value' | 'onChange'> & {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
};

export function TextAreaField({
  label,
  hint,
  onChange,
  ...input
}: TextAreaFieldProps): React.JSX.Element {
  return (
    <Field label={label} hint={hint}>
      <textarea
        className="glass-input"
        rows={3}
        onChange={event => onChange(event.target.value)}
        {...input}
      />
    </Field>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
}

type SelectFieldProps<T extends string> = Omit<
  React.ComponentProps<'select'>,
  'value' | 'onChange' | 'children'
> & {
  label: string;
  hint?: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
};

export function SelectField<T extends string>({
  label,
  hint,
  options,
  onChange,
  ...input
}: SelectFieldProps<T>): React.JSX.Element {
  return (
    <Field label={label} hint={hint}>
      <select
        className="glass-input"
        onChange={event => onChange(event.target.value as T)}
        {...input}>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function CheckboxField({ label, checked, onChange }: CheckboxFieldProps): React.JSX.Element {
  return (
    <label className="inventory-checkbox">
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

/** Menu options for a list of properties, buildings or anything else with a name. */
export function toOptions(items: readonly { id: string; name: string }[]): Option<string>[] {
  return items.map(({ id, name }) => ({ value: id, label: name }));
}
