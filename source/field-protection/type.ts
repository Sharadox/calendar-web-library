import type { ReactNode } from "react";

/**
 * How a field's value is kept: end-to-end encrypted (only the person and those they share with can read it), or not
 * encrypted (always with its reason). The names follow interface-web-library's `EncryptionBadge`.
 */
export type FieldProtection = "end-to-end-encrypted" | "not-encrypted";

/**
 * Draws a field's protection beside it (the application passes interface-web-library's `EncryptionBadge`):
 * `reason` says why a value isn't encrypted.
 */
export type RenderProtection = (protection: FieldProtection, reason?: string) => ReactNode;
