import { memo } from "react";
import Link from "next/link";
import { Trophy } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { podiumLabel, podiumMonth, votePodium } from "@/lib/voting/monthly-podium";
import { VoteTokenIcon } from "./VoteTokenIcon";
import s from "./VotePodium.module.css";

export const VotePodium = memo(function VotePodium({ language }: { language: AppLanguage }) {
  const title = podiumLabel[language][0];
  const month = podiumMonth(language, votePodium.month);
  return <section className={s.podium} aria-labelledby="vote-podium-heading" data-vote-podium={votePodium.month}>
    <Link href={`/armeria/clasificaciones?category=votes&month=${votePodium.month}&lang=${language}`} className={s.heading} prefetch={false}>
      <Trophy aria-hidden weight="duotone" size={35}/>
      <div>
        <h2 id="vote-podium-heading">{title}</h2>
        <time dateTime={votePodium.month}>{month}</time>
      </div>
    </Link>
    <ol className={s.places}>
      {votePodium.winners.map(({rank, guid, name, tokens}) => <li key={guid}>
        <Link prefetch={false} href={"/armeria/personaje/new/"+guid} className={s.player}>
          <span className={s.medal}>{rank}</span>
          <strong>{name}</strong>
        </Link>
        <span className={s.reward}>
          <VoteTokenIcon language={language} size={22} receipt={{site: title+" · "+month, points:tokens}}>
            <b>+{tokens}</b> Vote Tokens
          </VoteTokenIcon>
        </span>
      </li>)}
    </ol>
  </section>;
});
