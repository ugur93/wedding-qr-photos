import { cookies, headers } from "next/headers";
import { detectLang, LANG_COOKIE, STRINGS, type Lang } from "./index";

export async function getLang(): Promise<Lang> {
  const h = await headers();
  return detectLang(
    (await cookies()).get(LANG_COOKIE)?.value,
    h.get("accept-language"),
    h.get("x-vercel-ip-country")
  );
}

export const getStrings = async () => STRINGS[await getLang()];
