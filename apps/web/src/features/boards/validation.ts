/** Same limits as the API (CreateBoardDto). */
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 280;

export type BoardFieldError =
  { key: 'titleRequired' } | { key: 'tooLong'; values: { max: number } };

export type BoardErrors = {
  title?: BoardFieldError;
  description?: BoardFieldError;
};

/** The API trims the title and the description before counting them. */
export function validateBoard(values: {
  title: string;
  description: string;
}): BoardErrors {
  const errors: BoardErrors = {};
  const title = values.title.trim();
  if (!title) errors.title = { key: 'titleRequired' };
  else if (title.length > TITLE_MAX) {
    errors.title = { key: 'tooLong', values: { max: TITLE_MAX } };
  }
  if (values.description.trim().length > DESCRIPTION_MAX) {
    errors.description = { key: 'tooLong', values: { max: DESCRIPTION_MAX } };
  }
  return errors;
}
