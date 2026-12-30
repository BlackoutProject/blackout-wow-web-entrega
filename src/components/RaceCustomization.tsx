"use client";

import { useTranslation } from "react-i18next";
import { WarcraftSigil } from "./WarcraftSigil";

// Localized names: Blizzard's /es-es/game/races and /pt-br/game/races.
// Only names are used; Blackout offers these appearances through morphs.
const appearances = {
  es: ["Elfo del Vacío", "Mecagnomo", "Dracthyr", "Humano de Kul Tiras", "Pandaren", "Enano Hierro Negro", "Draenei forjado por la Luz", "Nocheterna", "Vulpera", "Trol Zandalari", "Orco Mag’har", "Tauren Monte Alto"],
  en: ["Void Elf", "Mechagnome", "Dracthyr", "Kul Tiran", "Pandaren", "Dark Iron Dwarf", "Lightforged Draenei", "Nightborne", "Vulpera", "Zandalari Troll", "Mag’har Orc", "Highmountain Tauren"],
  pt: ["Elfo Caótico", "Gnomecânico", "Dracthyr", "Kultireno", "Pandaren", "Anão Ferro Negro", "Draenei Forjado a Luz", "Filhos da Noite", "Vulpera", "Troll Zandalari", "Orc Mag’har", "Tauren Altamontês"],
  ru: ["Эльф Бездны", "Механогном", "Драктир", "Култирасец", "Пандарен", "Дворф Чёрного Железа", "Озарённый дреней", "Ночнорождённый", "Вульпера", "Зандаларский тролль", "Маг’хар", "Таурен Крутогорья"],
  it: ["Elfo del Vuoto", "Meccagnomo", "Dracthyr", "Kul Tirano", "Pandaren", "Nano Ferroscuro", "Draenei Forgialuce", "Nobile Oscuro", "Vulpera", "Troll Zandalari", "Orco Mag’har", "Tauren di Alto Monte"],
  de: ["Leerenelf", "Mechagnom", "Dracthyr", "Kul Tiraner", "Pandare", "Dunkeleisenzwerg", "Lichtgeschmiedeter Draenei", "Nachtgeborener", "Vulpera", "Zandalaritroll", "Mag’har-Orc", "Hochbergtaure"],
  fr: ["Elfe du Vide", "Mécagnome", "Dracthyr", "Kultirassien", "Pandaren", "Nain sombrefer", "Draeneï sancteforge", "Sacrenuit", "Vulpérin", "Troll zandalari", "Orc mag’har", "Tauren de Haut-Roc"],
};
const copy = {
  es: {
    eyebrow: "TU PERSONAJE · TU IDENTIDAD",
    title: "Una apariencia a tu medida.",
    racesTitle: "Más personalización para las razas de WotLK",
    racesText: "Dale tu estilo a las razas originales de WotLK con diseños custom y más opciones de apariencia que en el cliente original.",
    morphsTitle: "16 apariencias raciales jugables",
    morphsText: "Usa un objeto de morph custom para adoptar la apariencia de otra raza, como pandaren, y jugar con ella. Estas transformaciones visuales se aplican a tu personaje y son independientes de la raza base que eliges al crearlo.",
    more: "y más…",
  },
  en: {
    eyebrow: "YOUR CHARACTER · YOUR IDENTITY",
    title: "Make your appearance your own.",
    racesTitle: "Expanded customization for WotLK races",
    racesText: "Give the original WotLK races your own style with custom designs and more appearance options than the original client offers.",
    morphsTitle: "16 playable racial appearances",
    morphsText: "Use a custom morph item to take on another race’s appearance, such as pandaren, and play with it. These visual transformations apply to your character independently of the base race you choose at character creation.",
    more: "and more…",
  },
  pt: {
    eyebrow: "SEU PERSONAGEM · SUA IDENTIDADE",
    title: "Uma aparência do seu jeito.",
    racesTitle: "Mais personalização para as raças de WotLK",
    racesText: "Dê seu estilo às raças originais de WotLK com designs custom e mais opções de aparência do que no cliente original.",
    morphsTitle: "16 aparências raciais jogáveis",
    morphsText: "Use um item de morph custom para adotar a aparência de outra raça, como pandaren, e jogar com ela. Essas transformações visuais são aplicadas ao personagem e são independentes da raça base escolhida na criação.",
    more: "e mais…",
  },
  ru: {
    eyebrow: "ТВОЙ ПЕРСОНАЖ · ТВОЙ СТИЛЬ",
    title: "Создай свой образ.",
    racesTitle: "Больше вариантов внешности для рас WotLK",
    racesText: "Новые варианты внешности для классических рас WotLK дополняют возможности оригинального клиента.",
    morphsTitle: "16 обликов игровых рас",
    morphsText: "Предметы для смены облика позволяют играть в образе другой расы, например пандарена. Выбранная при создании раса не меняется.",
    more: "и еще больше…",
  },
  it: {
    eyebrow: "IL TUO PERSONAGGIO · IL TUO STILE",
    title: "Scegli il tuo stile.",
    racesTitle: "Più opzioni per le razze di WotLK",
    racesText: "Personalizza le razze originali di WotLK con nuovi modelli e più opzioni rispetto al client classico.",
    morphsTitle: "16 aspetti di razze giocabili",
    morphsText: "Usa un oggetto di trasformazione per giocare con l’aspetto di un’altra razza, ad esempio un Pandaren. La razza scelta alla creazione rimane la stessa.",
    more: "e di più…",
  },
  de: {
    eyebrow: "DEIN CHARAKTER · DEIN STIL",
    title: "Gestalte deinen eigenen Look.",
    racesTitle: "Mehr Optionen für die Völker aus WotLK",
    racesText: "Entdecke neue Modelle und zusätzliche Anpassungsmöglichkeiten für die klassischen Völker aus WotLK.",
    morphsTitle: "16 spielbare Völkermodelle",
    morphsText: "Mit Verwandlungsgegenständen kannst du etwa als Pandare auftreten. Das bei der Charaktererstellung gewählte Volk bleibt dabei erhalten.",
    more: "und mehr…",
  },
  fr: {
    eyebrow: "TON PERSONNAGE · TON STYLE",
    title: "Crée un look à ton image.",
    racesTitle: "Plus d’options pour les races de WotLK",
    racesText: "Personnalise les races d’origine de WotLK avec des modèles et des apparences propres à Blackout.",
    morphsTitle: "16 apparences raciales jouables",
    morphsText: "Utilise un objet de transformation pour jouer sous les traits d’une autre race, comme les Pandarens. Seule l’apparence change. Ton personnage conserve la race choisie à sa création.",
    more: "et bien plus…",
  },
};

export function RaceCustomization() {
  const { i18n } = useTranslation();
  const language = i18n.language as keyof typeof copy;
  const c = copy[language] ?? copy.es;
  const names = appearances[language] ?? appearances.es;
  return (
    <section className="lore-customization" id="razas-y-morphs" aria-labelledby="customization-title">
      <header><span className="lore-kicker">{c.eyebrow}</span><h2 id="customization-title">{c.title}</h2></header>
      <div className="lore-customization-grid">
        <article><span className="server-emblem"><WarcraftSigil kind="mask"/></span><h3>{c.racesTitle}</h3><p>{c.racesText}</p></article>
        <article><span className="server-emblem"><WarcraftSigil kind="rune"/></span><h3>{c.morphsTitle}</h3><p>{c.morphsText}</p><ul>{names.map(name => <li key={name}>{name}</li>)}<li className="lore-customization-more">{c.more}</li></ul></article>
      </div>
    </section>
  );
}
