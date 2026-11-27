export function userDatabaseFixture<T extends { status: 'active' | 'disabled' }>(
  fixture: T,
): Omit<T, 'status'> & { banned: boolean } {
  const { status, ...fields } = fixture;
  return { ...fields, banned: status === 'disabled' };
}
