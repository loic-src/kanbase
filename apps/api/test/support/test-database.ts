import pg from 'pg';

/**
 * Name of the database in a test database URL. Throws unless it ends with
 * _test, so the e2e tests can never empty another database by mistake.
 */
export function testDatabaseName(url: string): string {
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(
      `Refusing to run e2e tests on "${name}": the database name must end with _test and contain only a-z, 0-9 and _.`,
    );
  }
  return name;
}

/** Creates the test database if it does not exist yet. */
export async function ensureTestDatabase(url: string): Promise<void> {
  const name = testDatabaseName(url);

  // Connect to the maintenance database: the test database may not exist.
  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const client = new pg.Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (rowCount === 0) {
      // Identifiers cannot be bound as parameters; the name is validated above.
      await client.query(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await client.end();
  }
}
