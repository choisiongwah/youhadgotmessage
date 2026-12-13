export function createSystemRepository(db) {
  return Object.freeze({
    isDatabaseReady() {
      const result = db.prepare('SELECT 1 AS ok').get();
      return result?.ok === 1;
    },
  });
}
