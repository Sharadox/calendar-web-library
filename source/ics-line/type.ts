/** One unfolded content line of an ICS file: its name and parameters upper case, its raw value, where it began. */
export type IcsLine = { name: string; parameters: Record<string, string>; value: string; line: number };
