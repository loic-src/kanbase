'use client';

import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import type { FieldErrors } from './validation';

type Values = Record<string, string>;

/**
 * Field state shared by the sign-in, sign-up and account forms: a field is
 * checked when left and on submit; an error goes as soon as the field is valid.
 * On submit, focus goes to the first invalid field (in `order`).
 * `checkUntouched: false`: until something is typed, leaving a field checks
 * nothing (a form someone may open, then cancel).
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

  // Typed, or filled in by a password manager, before React ran the page: it
  // is in the inputs only. Before paint, so no render empties them first.
  useLayoutEffect(() => {
    setValues((current) => {
      const typed = Object.entries(inputs.current).filter(
        ([name, input]) => input && input.value !== current[name],
      );
      if (typed.length === 0) return current;
      touched.current = true;
      return {
        ...current,
        ...Object.fromEntries(
          typed.map(([name, input]) => [name, input!.value]),
        ),
      };
    });
  }, []);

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

  return { values, errors, field, validateAll, setServerError };
}
