'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from './button';
import { TextField, type TextFieldProps } from './text-field';

/** A text field whose password can be shown (design system Field). */
export function PasswordField(props: Omit<TextFieldProps, 'type' | 'end'>) {
  const t = useTranslations('Ui');
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;

  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      end={
        <Button
          variant="ghost"
          size="sm"
          icon
          aria-label={shown ? t('hidePassword') : t('showPassword')}
          aria-pressed={shown}
          onClick={() => setShown((value) => !value)}
        >
          <Icon aria-hidden strokeWidth={1.75} />
        </Button>
      }
    />
  );
}
