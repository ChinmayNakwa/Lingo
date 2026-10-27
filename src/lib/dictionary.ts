import {
  GENDERS,
  languageOf,
  type Gender,
  type LanguageCode,
} from "./languages";
import type { Meaning } from "./supabase/database.types";

export type DictionaryEntry = {
  language: LanguageCode;
  word: string;
  phonetic: string | null;
  meanings: Meaning[];
  forms: string[];
};

type ApiBody = {
  word?: string;
  entries?: {
    partOfSpeech?: string;
    pronunciations?: { text?: string }[];
    forms?: { word?: string; tags?: string[] }[];
    synonyms?: string[];
    senses?: {
      definition?: string;
      examples?: string[];
      synonyms?: string[];
      tags?: string[];
    }[];
  }[];
};

// The English Wiktionary, so definitions are in English for every language.
// It has no audio.
const API_URL = "https://freedictionaryapi.com/api/v1/entries/";
const API_TIMEOUT_MS = 8000;
// Wiktionary lists related words among its examples, e.g. "Near-synonym: brief".
const RELATION_NOTE = /^(near-)?(synonym|antonym|hypernym|hyponym|coordinate term)s?:/i;
const SUGGEST_URL = "https://api.datamuse.com/words";
const SUGGEST_TIMEOUT_MS = 3000;
const MAX_SUGGESTIONS = 3;
// Letters in any script, plus apostrophes, hyphens and single spaces.
const WORD_PATTERN = /^\p{L}[\p{L}' -]{0,49}$/u;
const MAX_DEFINITIONS = 3;
const MAX_SYNONYMS = 6;
// German verbs have dozens of forms, separable ones included.
const MAX_FORMS: Record<LanguageCode, number> = { en: 20, de: 60 };
// Wiktionary's table markup arrives as forms, e.g. "no-table-tags".
const MARKUP_TAGS = ["table-tags", "inflection-template", "class"];
// For German, a form is kept only when it is an inflection of the word.
const INFLECTION_TAGS = new Set([
  "nominative",
  "genitive",
  "dative",
  "accusative",
  "singular",
  "plural",
  "present",
  "past",
  "preterite",
  "participle",
  "infinitive",
  "imperative",
  "subjunctive",
  "indicative",
  "first-person",
  "second-person",
  "third-person",
  "comparative",
  "superlative",
  "predicative",
]);
// Inflections that are wrong, dated, or the word with something else added.
const SKIPPED_TAGS = new Set([
  ...MARKUP_TAGS,
  "auxiliary",
  "nonstandard",
  "error-unknown-tag",
  "obsolete",
  "diminutive",
  "includes-article",
  "multiword-construction",
]);

export function cleanQuery(
  language: LanguageCode,
  input: string,
): string | null {
  let word = input.normalize("NFC").trim().replace(/\s+/g, " ");
  if (languageOf(language).lowercase) {
    word = word.toLowerCase();
  }
  return WORD_PATTERN.test(word) ? word : null;
}

// The spellings to try, in order. German nouns are capitalised, so "hund"
// is also tried as "Hund".
export function lookupCandidates(
  language: LanguageCode,
  word: string,
): string[] {
  if (!languageOf(language).tryCapitalised) {
    return [word];
  }
  const lower = word.toLowerCase();
  const capitalised = lower.charAt(0).toUpperCase() + lower.slice(1);
  return [...new Set([word, lower, capitalised])];
}

function keepForm(language: LanguageCode, tags: string[]) {
  if (language === "en") {
    return !tags.some((tag) => MARKUP_TAGS.includes(tag));
  }
  return (
    !tags.some((tag) => SKIPPED_TAGS.has(tag)) &&
    tags.some((tag) => INFLECTION_TAGS.has(tag))
  );
}

// Inflected forms such as "ran" for "run", without the word itself.
function pickForms(
  language: LanguageCode,
  word: string,
  entries: NonNullable<ApiBody["entries"]>,
) {
  const picked = new Set<string>();
  for (const form of entries.flatMap((entry) => entry.forms ?? [])) {
    if (!keepForm(language, form.tags ?? [])) continue;
    const candidate = cleanQuery(language, form.word ?? "");
    if (candidate && candidate !== word) {
      picked.add(candidate);
    }
  }
  return [...picked].slice(0, MAX_FORMS[language]);
}

// A noun's gender, when a sense names exactly one.
function genderOf(entry: NonNullable<ApiBody["entries"]>[number]) {
  if (entry.partOfSpeech !== "noun") {
    return undefined;
  }
  for (const sense of entry.senses ?? []) {
    const genders = GENDERS.filter((gender) => sense.tags?.includes(gender));
    if (genders.length === 1) {
      return genders[0];
    }
  }
  return undefined;
}

export function normalise(
  language: LanguageCode,
  word: string,
  body: ApiBody,
): DictionaryEntry | null {
  const entries = body.entries ?? [];
  // "der See" (lake) and "die See" (sea) stay apart.
  const byKind = new Map<string, Meaning>();

  for (const entry of entries) {
    const partOfSpeech = entry.partOfSpeech || "other";
    const gender: Gender | undefined = genderOf(entry);
    const key = `${partOfSpeech}:${gender ?? ""}`;
    const merged = byKind.get(key) ?? {
      partOfSpeech,
      definitions: [],
      synonyms: [],
      ...(gender && { gender }),
    };

    for (const sense of entry.senses ?? []) {
      if (!sense.definition) continue;
      if (merged.definitions.length < MAX_DEFINITIONS) {
        const example = sense.examples?.find((item) => !RELATION_NOTE.test(item));
        merged.definitions.push(
          example
            ? { definition: sense.definition, example }
            : { definition: sense.definition },
        );
      }
      merged.synonyms.push(...(sense.synonyms ?? []));
    }
    merged.synonyms.push(...(entry.synonyms ?? []));

    byKind.set(key, merged);
  }

  const meanings = [...byKind.values()]
    .filter((meaning) => meaning.definitions.length > 0)
    .map((meaning) => ({
      ...meaning,
      synonyms: [...new Set(meaning.synonyms)].slice(0, MAX_SYNONYMS),
    }));

  if (meanings.length === 0) {
    return null;
  }

  const phonetic =
    entries
      .flatMap((entry) => entry.pronunciations ?? [])
      .find((item) => item.text)?.text ?? null;

  // The dictionary may answer "arm" with "Arm"; keep its spelling.
  const spelled = cleanQuery(language, body.word ?? "");
  const headword =
    spelled && spelled.toLowerCase() === word.toLowerCase() ? spelled : word;

  return {
    language,
    word: headword,
    phonetic,
    meanings,
    forms: pickForms(language, headword, entries),
  };
}

// Returns null on a 404; throws when the source is unreachable.
async function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Dictionary API responded with ${response.status}`);
  }
  return response.json();
}

// True when every sense only points at another word, as "haus" does with
// "singular imperative of hausen".
export function isOnlyForms(body: ApiBody): boolean {
  const senses = (body.entries ?? [])
    .flatMap((entry) => entry.senses ?? [])
    .filter((sense) => sense.definition);
  return (
    senses.length > 0 &&
    senses.every(
      (sense) =>
        sense.tags?.includes("form of") ||
        /^inflection of\b/i.test(sense.definition ?? ""),
    )
  );
}

// Null when the dictionary has no entry; throws when it is unreachable.
async function fetchEntry(language: LanguageCode, word: string) {
  const body = (await fetchJson(
    `${API_URL}${language}/${encodeURIComponent(word)}`,
    API_TIMEOUT_MS,
  )) as ApiBody | null;
  const entry = body ? normalise(language, word, body) : null;
  return entry ? { entry, onlyForms: isOnlyForms(body!) } : null;
}

// Tries each spelling in turn. A word of its own beats a form of another
// word, so "haus" finds "Haus" rather than the imperative of "hausen".
export async function lookUp(
  language: LanguageCode,
  typed: string,
): Promise<DictionaryEntry | null> {
  let fallback: DictionaryEntry | null = null;
  for (const candidate of lookupCandidates(language, typed)) {
    const found = await fetchEntry(language, candidate);
    if (!found) continue;
    if (!found.onlyForms) {
      return found.entry;
    }
    fallback ??= found.entry;
  }
  return fallback;
}

// Keeps the usable spellings from a Datamuse response, best match first.
export function pickSuggestions(word: string, results: unknown): string[] {
  if (!Array.isArray(results)) {
    return [];
  }

  const picked = new Set<string>();
  for (const item of results as { word?: unknown }[]) {
    const candidate =
      typeof item?.word === "string" ? cleanQuery("en", item.word) : null;
    if (candidate && candidate !== word) {
      picked.add(candidate);
    }
  }
  return [...picked].slice(0, MAX_SUGGESTIONS);
}

// Close English spellings for a word the dictionary does not have. Empty on
// any failure.
export async function suggestSpellings(word: string): Promise<string[]> {
  try {
    const url = `${SUGGEST_URL}?sp=${encodeURIComponent(word)}&max=6`;
    return pickSuggestions(word, await fetchJson(url, SUGGEST_TIMEOUT_MS));
  } catch {
    return [];
  }
}
