'use client';

import { useStoredChoice } from '../../lib/use-stored-choice';

export const DESCRIPTION_MODE_KEY = 'kanbase-description-mode';

export type DescriptionMode = 'text' | 'markdown';

const isDescriptionMode = (value: unknown): value is DescriptionMode =>
  value === 'text' || value === 'markdown';

/** The description's editing mode last chosen (Texte by default). */
export function useDescriptionMode(): [
  DescriptionMode,
  (mode: DescriptionMode) => void,
] {
  return useStoredChoice(DESCRIPTION_MODE_KEY, isDescriptionMode, 'text');
}
