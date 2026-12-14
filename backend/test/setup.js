// Never inherit live service keys or endpoints from a developer's shell.
for (const key of Object.keys(process.env)) {
  if (
    /^(?:NVIDIA_|GROQ_|LLM_|DISCORD_|GITHUB_|SMTP_|EMAIL_|MONGODB_|SESSION_|CORS_ORIGIN|RATE_LIMIT_STORE)/.test(
      key
    )
  )
    delete process.env[key];
}
Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  MONGOMS_RUNTIME_DOWNLOAD: 'false',
});
