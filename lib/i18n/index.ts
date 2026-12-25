import { en, type Strings } from "./en";
import { tr } from "./tr";
import { nb } from "./nb";
import type { Lang } from "./detect";

export * from "./detect";
export type { Strings };
export const STRINGS: Record<Lang, Strings> = { en, tr, nb };
