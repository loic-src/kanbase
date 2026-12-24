'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { FieldErrors } from './validation';

type Values = Record<string, string>;

/**
 * Field state shared by the sign-in, sign-up and account forms: a field is checked
 * when left and on submit; an error goes as soon as the field is valid.
 * On submit, focus goes to the first invalid field (in `order`).
 * `checkUntouched: false`: until something is typed, leaving a field checks
 * nothing (a page someone may only be reading).
 */
export function useAuthForm<T extends Values>(
  initial: T,
  validate: (values: T) => FieldErrors<T>,
  order: (keyof T)[],
  { checkUntouched = true } = {},
) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const touched = useRef(false);
  const inputs = useRef<Partial<Record<keyof T, HTMLInputElement | null>>>({});

  function check(name: keyof T, next: T) {
    setErrors((current) => ({ ...current, [name]: validate(next)[name] }));
  }

  function field(name: keyof T) {
    return {
      name: String(name),
      value: values[name],
      ref: (input: HTMLInputElement | null) => {
        inputs.current[name] = input;
      },
      onChange: (event: { target: { value: string } }) => {
        touched.current = true;
        const next = { ...values, [name]: event.target.value };
        setValues(next);
        if (errors[name]) check(name, next);
      },
      onBlur: () => {
        if (checkUntouched || touched.current) check(name, values);
      },
    };
  }

  /** Validates everything; returns true when the form can be sent. */
  function validateAll(event: FormEvent): boolean {
    event.preventDefault();
    const all = validate(values);
    setErrors(all);
    const first = order.find((name) => all[name]);
    if (first === undefined) return true;
    inputs.current[first]?.focus();
    return false;
  }

  /** Puts an error the server found on a field, and focuses it. */
  function setServerError(name: keyof T, error: FieldErrors<T>[keyof T]) {
    setErrors((current) => ({ ...current, [name]: error }));
    inputs.current[name]?.focus();
  }

  /** Starts again from these values, as if nothing had been typed. */
  function reset(next: T) {
    touched.current = false;
    setValues(next);
    setErrors({});
  }

  return { values, errors, field, validateAll, setServerError, reset };
}
