import type { CalendarLocale } from "@sharadox/calendar-web-library/calendar-words/type";

/** What a member may do besides reading (reading is holding the key: always). */
export interface SharePermissions {
  write: boolean;
  delete: boolean;
  share: boolean;
}

/** An account found by its Identifier, to share with. */
export interface ShareAccount {
  identifier: string;
  /** Its Name, when it shows one. */
  name?: string;
  /** Its fingerprint (end-to-end-encryption-web-library's `fingerprint`: 8 groups of 4). */
  fingerprint: string;
}

/** Someone who can open the calendar. */
export interface CalendarMember extends ShareAccount {
  /** The member's id (folder-client's member id). */
  id: string;
  /** The calendar's owner: every permission, never removed. */
  owner: boolean;
  /** Invited, not accepted yet. */
  pending: boolean;
  /** This account itself. */
  you?: boolean;
  permissions: SharePermissions;
}

export interface CalendarShareDialogProperties {
  open: boolean;
  locale: CalendarLocale;
  /** The calendar's name. */
  calendarName: string;
  members: readonly CalendarMember[];
  /** Whether this account may share: finding, permissions and Remove show only then. */
  canShare: boolean;
  /** Finds an account by its Identifier (never by email): null when none has it. */
  onFind: (identifier: string) => Promise<ShareAccount | null>;
  /** Shares with the account found (folder-client's `memberAdd`): true once shared. */
  onShare: (account: ShareAccount, permissions: SharePermissions) => Promise<boolean>;
  /** Changes a member's permissions (`memberSet`): false when refused, so they go back. */
  onMemberSet: (memberId: string, permissions: SharePermissions) => Promise<boolean>;
  /** Removes a member (`memberRemove`, then the key's rotation): false when refused, so they come back. */
  onMemberRemove: (memberId: string) => Promise<boolean>;
  onClose: () => void;
}
