const read = (name: string) => process.env[name]?.trim() ?? "";

export const discordConfig = {
  clientId: read("DISCORD_CLIENT_ID"),
  clientSecret: read("DISCORD_CLIENT_SECRET"),
  /** Facultatif : sans lui, le serveur est retrouvé grâce au rôle. */
  guildId: read("DISCORD_GUILD_ID"),
  requiredRoleId: read("DISCORD_REQUIRED_ROLE_ID") || "1489721198073090078",
  /** Rôles autorisés à relire, en plus des administrateurs du serveur. */
  reviewerRoleIds: (read("DISCORD_REVIEWER_ROLE_ID") || "1557890474071826592").split(/[\s,;]+/).filter(Boolean),
};

export const discordReady = Boolean(discordConfig.clientId && discordConfig.clientSecret);

export const maxVideoBytes = (Number(read("UPLOAD_MAX_MB")) || 500) * 1024 * 1024;
