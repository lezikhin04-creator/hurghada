import { useState } from 'react';

export const required = (value, message) => value ? '' : message;

export function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + day;
}

export function dateError(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || !Number.isFinite(Date.parse(value))) return 'Choose a date.';
  return value < today() ? 'Choose today or a later date.' : '';
}

export function emailError(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Enter a valid email address.';
}

export function phoneError(value) {
  const length = value.replace(/\D/g, '').length;
  return /^\+?[\d\s().-]+$/.test(value) && length >= 7 && length <= 15 ? '' : 'Enter a valid phone number.';
}

export function quantityError(value, min, max, message) {
  const count = Number(value);
  return value !== '' && Number.isInteger(count) && count >= min && count <= max ? '' : message;
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('en', { dateStyle:'long', timeZone:'UTC' }).format(new Date(value + 'T00:00:00Z'));
}

export function useLocalForm(validate, onValid) {
  const [errors, setErrors] = useState({});
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [
      key, form.elements.namedItem(key)?.type === 'password' ? String(value) : String(value).trim(),
    ]));
    const next = Object.fromEntries(Object.entries(validate(values)).filter(([, message]) => message));
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      form.elements.namedItem(first)?.focus();
      return;
    }
    onValid(values);
  }

  function clear(field) {
    if (!errors[field]) return;
    setErrors(current => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  return { errors, submit, clear };
}

export function Field({ id, label, error, clear, icon, className = '', type, options, ...props }) {
  const input = {
    ...props, id, name:props.name || id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? id + '-error' : undefined,
    onChange: event => {
      clear?.(props.name || id);
      props.onChange?.(event);
    },
  };
  return <div className={'request-field ' + className}>
    <label htmlFor={id} className="request-field__label">{label}</label>
    <div className="request-field__control">
      {icon && <span className="request-field__icon" aria-hidden="true">{icon}</span>}
      {options ? <select {...input}>{options.map(option => {
        const [value, title] = Array.isArray(option) ? option : [option, option];
        return <option value={value} key={value}>{title}</option>;
      })}</select> : type === 'textarea' ? <textarea {...input} /> : <input type={type || 'text'} {...input} />}
    </div>
    {error && <p id={id + '-error'} className="request-field__error" role="alert">{error}</p>}
  </div>;
}

export function ReceiptDetails({ rows }) {
  return <dl className="request-receipt">
    {rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}
