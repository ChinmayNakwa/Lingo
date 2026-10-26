// The languages words can be looked up in. Everything that differs between
// them lives here.

export const LANGUAGE_COOKIE = "lang";

export const GENDERS = ["masculine", "feminine", "neuter"] as const;
export type Gender = (typeof GENDERS)[number];

export type Language = {
  code: string;
  label: string;
  // Words are stored and looked up in lowercase.
  lowercase: boolean;
  // "hund" is also tried as "Hund", since nouns are capitalised.
  tryCapitalised: boolean;
  // Close spellings come from Datamuse, which only knows English.
  suggestions: boolean;
  // A sentence may use the word with a different ending, as in "laconically".
  stems: boolean;
  // "kommt an" may be split: "Er kommt morgen an."
  separableVerbs: boolean;
  // The article shown before a noun of each gender.
  articles?: Record<Gender, string>;
};

export const LANGUAGES = [
  {
    code: "en",
    label: "English",
    lowercase: true,
    tryCapitalised: false,
    suggestions: true,
    stems: true,
    separableVerbs: false,
  },
  {
    code: "de",
    label: "German",
    lowercase: false,
    tryCapitalised: true,
    suggestions: false,
    stems: false,
    separableVerbs: true,
    articles: { masculine: "der", feminine: "die", neuter: "das" },
  },
] as const satisfies readonly Language[];

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export function isLanguage(value: unknown): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}

export function languageOf(code: LanguageCode): Language {
  return LANGUAGES.find((language) => language.code === code)!;
}

// "der" for a masculine German noun; null when the language has no articles.
export function articleFor(
  code: LanguageCode,
  gender: Gender | undefined,
): string | null {
  const articles = languageOf(code).articles;
  return gender && articles ? articles[gender] : null;
}

export function wordHref(code: LanguageCode, word: string): string {
  return `/words/${code}/${encodeURIComponent(word)}`;
}
