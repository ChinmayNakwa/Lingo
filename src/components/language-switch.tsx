import { setLanguage } from "@/app/actions/language";
import { getLanguage } from "@/lib/active-language";
import { LANGUAGES } from "@/lib/languages";

// Which language search, My words and review are working in.
export async function LanguageSwitch() {
  const active = await getLanguage();

  return (
    <form
      action={setLanguage}
      role="group"
      aria-label="Language"
      className="flex rounded-full border-2 border-ink bg-card p-0.5 text-sm font-bold"
    >
      {LANGUAGES.map((language) => {
        const pressed = language.code === active;
        return (
          <button
            key={language.code}
            type="submit"
            name="language"
            value={language.code}
            aria-pressed={pressed}
            title={language.label}
            className={`cursor-pointer rounded-full px-2.5 ${pressed ? "bg-grape text-card" : ""}`}
          >
            <span aria-hidden="true">{language.code.toUpperCase()}</span>
            <span className="sr-only">{language.label}</span>
          </button>
        );
      })}
    </form>
  );
}
