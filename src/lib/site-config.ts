/**
 * URLs públicas del sitio (variables NEXT_PUBLIC_*).
 * Widget: Discord → Configuración del servidor → Widget → ID del servidor.
 */
export const DISCORD_WIDGET_URL =
  process.env.NEXT_PUBLIC_DISCORD_WIDGET_URL?.trim() ??
  "https://discord.com/widget?id=1026731303925710948&theme=dark";

export const DISCORD_INVITE_URL =
  process.env.NEXT_PUBLIC_DISCORD_INVITE_URL?.trim() ??
  "https://discord.gg/aH7cXcUUn4";

export const hasDiscordWidget = DISCORD_WIDGET_URL.length > 0;

export const hasDiscordInvite = DISCORD_INVITE_URL.length > 0;
export const realmlistCommand = "set realmlist logon.blackout-wow.com";

export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@Blackout-WoW-255";
export const TIKTOK_PROFILE_URL = "https://www.tiktok.com/@blackoutwow2026";
export const FACEBOOK_PAGE_URL = "https://www.facebook.com/BlackoutWoW255/";
export const X_PROFILE_URL = "https://x.com/Blackoutwow255";
export const TELEGRAM_CHANNEL_URL = "https://t.me/BlackoutWoW255";
export const REDDIT_PROFILE_URL = "https://www.reddit.com/user/Blackout-WoW/";
