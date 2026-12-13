export function createHealthService({ systemRepository }) {
  return Object.freeze({
    getHealth() {
      return {
        status: 'ok',
        database: systemRepository.isDatabaseReady() ? 'ok' : 'error',
      };
    },
  });
}
