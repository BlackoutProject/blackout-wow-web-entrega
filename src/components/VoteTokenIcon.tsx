import Image from "next/image";
import styles from "./VoteTokenIcon.module.css";

// Item 61029, display 100480 in the Blackout client.
export function VoteTokenIcon({ size = 56 }: { size?: number }) {
  return (
    <span className={styles.item} data-item-id="61029" aria-hidden="true"
      title="Vote Token · #61029" style={{ width: size, height: size }}>
      <Image src="/vote-token-61029.png" alt="" width={size} height={size} unoptimized />
    </span>
  );
}
