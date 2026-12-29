"use client";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { SiteShell } from "./SiteShell";
import { resolveAppLanguage } from "@/i18n/settings";
import { homeOverviewCopy } from "@/lib/home-overview-copy";
import { steelHomeCopy } from "@/lib/steel-home-copy";
import { BlackoutHero } from "./BlackoutHero";
import { ArmorySpotlight } from "./ArmorySpotlight";
import { HomePortal } from "./HomePortal";
import { DiscordCommunity } from "./DiscordCommunity";
import { HomeTrailer } from "./HomeTrailer";
import { ArrowRight } from "@phosphor-icons/react";
import { HomeFeatureShowcase } from "./HomeFeatureShowcase";
import { GameplayGallery } from "./GameplayGallery";
import { HomeBattles } from "./HomeBattles";
import worldStyles from "./HomeWorld.module.css";

function HeadingLines({ text }: { text: string }) { return <>{text.split("\n").map((line,index) => <span key={index} className={`wc-heading-line${index ? " wc-heading-accent" : ""}`}>{line}{" "}</span>)}</>; }

export default function WarcraftHome() {
  const { i18n } = useTranslation();
  const locale = resolveAppLanguage(i18n.language);
  const overview = homeOverviewCopy[locale];
  const steel = steelHomeCopy[locale];
  const highlights = overview.highlights.map((item, index) => ({ ...item, title: [steel.classesTitle,steel.systemsTitle,steel.characterTitle][index], text: [steel.classesText, steel.systemsText, steel.characterText][index] }));
  return <SiteShell>
    <BlackoutHero />
    <HomePortal />
    <ArmorySpotlight />
    <HomeTrailer />
    <section className={`${worldStyles.world} wc-section wc-home-overview`} id="reino" aria-labelledby="world-title">
      <div className="wc-wrap">
        <header className={worldStyles.heading} data-reveal="0"><p className="wc-kicker">{overview.overviewTag}</p><h2 id="world-title"><HeadingLines text={steel.worldTitle}/></h2><p>{overview.overviewIntro}</p></header>
        <HomeBattles copy={overview}/>
        <HomeFeatureShowcase items={highlights} labels={[overview.serverSections[0],overview.serverSections[4],overview.serverSections[5]]} actions={steel.actions} navigationLabel={overview.serverNavigation}/>
        <div className={worldStyles.invitation} data-reveal="0"><Link className="wc-button" href="/servidor">{overview.detailsLink}<ArrowRight size={20} aria-hidden="true"/></Link></div>
        <GameplayGallery topic="collection" featured/>
      </div>
    </section>
    <DiscordCommunity />
  </SiteShell>;
}
