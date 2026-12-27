module.exports = {
  apps: [
    {
      name: 'imrane.bot',
      script: 'index.js',
      node_args: '--max-old-space-size=512 --optimize-for-size',
      autorestart: true,
      max_memory_restart: '450M',
      watch: false,
      env: {
        NODE_ENV: 'production',
        TZ: 'Africa/Casablanca',
        PORT: 3000,
      },
    },
  ],
};
