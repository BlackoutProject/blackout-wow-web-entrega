import type { AppLanguage } from "@/i18n/settings";
import type { ArmoryItem } from "@/lib/armory/types";
import { armoryCopy, itemStatLabel } from "@/lib/armory/copy";
import styles from "./ItemAttributes.module.css";

export function ItemAttributes({ item, language }: { item: ArmoryItem; language: AppLanguage }) {
  const copy = armoryCopy[language], number = (n: number) => n.toLocaleString(language, { maximumFractionDigits: 2 });
  return <div className={styles.attributes}>
    <dl>{item.itemLevel !== null && <div><dt>{copy.itemLevel}</dt><dd>{number(item.itemLevel)}</dd></div>}{item.requiredLevel !== null && <div><dt>{copy.requiredLevel}</dt><dd>{number(item.requiredLevel)}</dd></div>}{!!item.armor && <div><dt>{copy.statLabels.armor}</dt><dd>{number(item.armor)}</dd></div>}{!!item.damageMax && <div><dt>{copy.damage}</dt><dd>{number(item.damageMin ?? 0)}–{number(item.damageMax)}</dd></div>}{!!item.damageMax && !!item.delay && <div><dt>{copy.speed}</dt><dd>{number(item.delay / 1000)} s</dd></div>}</dl>
    {!!item.stats.length && <><h4>{copy.baseStats}</h4><ul>{item.stats.map((stat, index) => <li key={index}><span>{itemStatLabel(stat.type, language)}</span><strong>{stat.value > 0 ? "+" : ""}{number(stat.value)}</strong></li>)}</ul></>}
    {item.description && <p className={styles.description}>{item.description}</p>}
    <p className={styles.note}>{copy.itemNote}</p>
  </div>;
}
