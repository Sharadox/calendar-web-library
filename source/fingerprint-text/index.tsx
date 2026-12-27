"use client";
import { CopyButton } from "@sharadox/interface-web-library/copy-button";
import { classNames } from "@sharadox/web-library/class-name";
import { CALENDAR_WORDS, say } from "@sharadox/calendar-web-library/calendar-words";
import type { FingerprintTextProperties } from "@sharadox/calendar-web-library/fingerprint-text/type";
import styles from "./index.module.scss";

/**
 * An account's fingerprint, its 8 groups of 4 laid out to read aloud and compare (4 a row, 2 rows on a phone's
 * width), with a copy button.
 *
 * @example
 * <FingerprintText locale="en" label="Fingerprint of ana" fingerprint="3F2A 91C0 …" />
 */
export function FingerprintText({ locale, fingerprint, label, className }: FingerprintTextProperties) {
  return (
    <div role="group" aria-label={label} className={classNames(styles.fingerprint, className)}>
      <code className={styles.groups}>
        {fingerprint.split(" ").map((part, index) => (
          <span key={index} data-testid="fingerprint-group" className={styles.group}>
            {part}
          </span>
        ))}
      </code>
      <CopyButton
        value={fingerprint}
        label={say(CALENDAR_WORDS.common.copy, locale)}
        copiedLabel={say(CALENDAR_WORDS.common.copied, locale)}
      />
    </div>
  );
}
