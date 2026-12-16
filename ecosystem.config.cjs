module.exports = {
  apps: [
    {
      name: 'whimsy-nails',
      script: './dist/server.mjs',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },
  ],
};
