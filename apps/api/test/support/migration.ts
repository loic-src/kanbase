import { readFileSync } from 'node:fs';

/**
 * A migration's statements after its `-- Backfill` line, comments dropped:
 * the data part, which a test runs again on rows it wrote.
 */
export function backfill(migration: string): string[] {
  const sql = readFileSync(
    new URL(
      `../../prisma/migrations/${migration}/migration.sql`,
      import.meta.url,
    ),
    'utf8',
  );
  const [, after] = sql.split(/^-- Backfill.*$/m);
  return after
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}
