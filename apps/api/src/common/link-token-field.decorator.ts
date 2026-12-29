import { TextField } from './text-field.decorator.js';

/** The token of a link sent by email. */
export const LinkTokenField = () =>
  TextField(
    100,
    'token-from-the-email',
    'After `#token=` in the emailed link.',
  );
