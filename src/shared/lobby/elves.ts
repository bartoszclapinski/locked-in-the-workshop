/** Technical ids in the order of the GDD table; the names are in the clients' `strings.ts`. */
export const ELF_IDS = ['strongman', 'handyman', 'tiny', 'uvTorch', 'runeReader', 'keenEar'] as const;

export type ElfId = (typeof ELF_IDS)[number];

export function isElfId(value: unknown): value is ElfId {
  return (ELF_IDS as readonly unknown[]).includes(value);
}
