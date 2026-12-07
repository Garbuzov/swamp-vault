/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular module dependencies make the graph hard to reason about; break them.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'client-does-not-import-server',
      severity: 'error',
      comment: 'The browser client must never reach into the server package.',
      from: { path: '^src' },
      to: { path: '^server' },
    },
    {
      name: 'server-does-not-import-client',
      severity: 'error',
      comment: 'The server must never depend on browser code.',
      from: { path: '^server' },
      to: { path: '^src' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: '^(dist|coverage|test-results|playwright-report|node_modules|e2e|design|sandbox)',
    },
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
