// pm2 start ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "evaluate",
      script: "src/index.js",
      interpreter: "node",
      node_args: "--max-old-space-size=32",
      cwd: __dirname,
      env: { PORT: 3000 },
      // Safety net: restart if memory ever grows past this.
      max_memory_restart: "100M",
    },
  ],
};
