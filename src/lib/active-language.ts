import "server-only";
import { cookies } from "next/headers";
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  LANGUAGE_COOKIE,
  type LanguageCode,
} from "./languages";

// The language the user is collecting words in, as set by <LanguageSwitch>.
export async function getLanguage(): Promise<LanguageCode> {
  const value = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}
