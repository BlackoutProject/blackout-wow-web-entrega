import { Shield } from "@phosphor-icons/react";
import styles from "./ClassIcon.module.css";

// Blizzard classicon_* tiles, ordered by retail class ID (1–13).
const classes = [
  "warrior", "paladin", "hunter", "rogue", "priest", "deathknight", "shaman",
  "mage", "warlock", "monk", "druid", "demonhunter", "evoker",
] as const;

export function ClassIcon({ classId, small = false }: { classId: number; small?: boolean }) {
  const index = classId - 1;
  if (!classes[index]) return small ? null : <Shield size={25} weight="duotone" aria-hidden/>;
  return <span
    aria-hidden="true"
    className={small ? styles.small : styles.icon}
    style={{ backgroundPosition: `${100 * index / (classes.length - 1)}% center` }}
  />;
}
