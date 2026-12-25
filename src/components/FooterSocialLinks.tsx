import {
  DiscordLogo, FacebookLogo, RedditLogo, TelegramLogo, TiktokLogo, XLogo, YoutubeLogo,
} from '@phosphor-icons/react/ssr';
import {
  DISCORD_INVITE_URL, FACEBOOK_PAGE_URL, REDDIT_PROFILE_URL, TELEGRAM_CHANNEL_URL,
  TIKTOK_PROFILE_URL, X_PROFILE_URL, YOUTUBE_CHANNEL_URL,
} from '@/lib/site-config';

const socialLinks = [
  {name: 'Discord', href: DISCORD_INVITE_URL, Logo: DiscordLogo},
  {name: 'YouTube', href: YOUTUBE_CHANNEL_URL, Logo: YoutubeLogo},
  {name: 'TikTok', href: TIKTOK_PROFILE_URL, Logo: TiktokLogo},
  {name: 'Facebook', href: FACEBOOK_PAGE_URL, Logo: FacebookLogo},
  {name: 'X (Twitter)', href: X_PROFILE_URL, Logo: XLogo},
  {name: 'Telegram', href: TELEGRAM_CHANNEL_URL, Logo: TelegramLogo},
  {name: 'Reddit', href: REDDIT_PROFILE_URL, Logo: RedditLogo},
];

export function FooterSocialLinks() {
  return <div className="site-socials">
    {socialLinks.map(({name, href, Logo}) => <a
      key={name} href={href} target="_blank" rel="noopener noreferrer"
      className="site-community" aria-label={name} title={name}
    >
      <Logo weight="fill" size={22} aria-hidden="true" />
      {name === 'Discord' && <><span>Discord</span><span aria-hidden="true">↗</span></>}
    </a>)}
  </div>;
}
