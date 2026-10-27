import { getLanguage } from "@/lib/active-language";
import { LANGUAGES } from "@/lib/languages";
import { LanguageButtons } from "./language-buttons";

// Which language search, My words and review are working in.
export async function LanguageSwitch() {
  return (
    <LanguageButtons
      active={await getLanguage()}
      languages={LANGUAGES.map(({ code, label }) => ({ code, label }))}
    />
  );
}
