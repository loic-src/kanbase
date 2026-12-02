import { testDatabaseName } from './test-database.js';

describe('testDatabaseName', () => {
  it('returns the database name of a test database URL', () => {
    expect(
      testDatabaseName('postgresql://u:p@localhost:5432/kanbase_test'),
    ).toBe('kanbase_test');
  });

  it('ignores query parameters', () => {
    expect(
      testDatabaseName('postgresql://u:p@db:5432/kanbase_test?sslmode=disable'),
    ).toBe('kanbase_test');
  });

  it('refuses a database whose name does not end with _test', () => {
    expect(() =>
      testDatabaseName('postgresql://u:p@localhost:5432/kanbase'),
    ).toThrow(/_test/);
  });

  it('refuses a name with characters other than lowercase letters, digits and _', () => {
    expect(() =>
      testDatabaseName('postgresql://u:p@localhost:5432/x%22%3B%20drop_test'),
    ).toThrow(/_test/);
  });
});
