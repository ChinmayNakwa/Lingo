import { languageOf, type LanguageCode } from "./languages";

export const MIN_SENTENCE_LENGTH = 10;
export const MAX_SENTENCE_LENGTH = 280;

// How many extra letters an ending may add, as in "laconically" for "laconic".
const MAX_SUFFIX = 5;
// Shorter words must appear exactly, so "go" does not match "good".
const MIN_STEM = 3;
// Anything that is not a letter in any script, so "ü" is part of a word.
const NOT_LETTER = "[^\\p{L}]";

function escapeForPattern(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tidy(text: string) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ");
}

function wholeWord(pattern: string) {
  return new RegExp(`(^|${NOT_LETTER})${pattern}($|${NOT_LETTER})`, "u");
}

// Drops a final "e" or "y" so "arguing" and "happily" still match.
function stemOf(word: string) {
  return word.length > MIN_STEM && /[ey]$/.test(word)
    ? word.slice(0, -1)
    : word;
}

// "kommt an" also matches "kommt morgen an": the parts in order, with any
// words between them.
function splitPattern(form: string) {
  return form
    .split(" ")
    .map(escapeForPattern)
    .join(`${NOT_LETTER}(?:.*${NOT_LETTER})?`);
}

// True when the sentence has the word, one of its dictionary forms, or (for
// languages with stems) the word with a different ending. Irregular forms
// only pass if listed in `forms`.
export function usesWord(
  language: LanguageCode,
  sentence: string,
  word: string,
  forms: string[],
): boolean {
  const { stems, separableVerbs } = languageOf(language);
  const text = tidy(sentence);

  const exact = [word, ...forms].some((candidate) =>
    wholeWord(escapeForPattern(tidy(candidate))).test(text),
  );
  if (exact) {
    return true;
  }

  if (separableVerbs) {
    const split = forms
      .map(tidy)
      .filter((form) => form.includes(" "))
      .some((form) => wholeWord(splitPattern(form)).test(text));
    if (split) {
      return true;
    }
  }

  if (!stems) {
    return false;
  }
  const stem = stemOf(tidy(word));
  if (stem.length < MIN_STEM) {
    return false;
  }
  const spare = MAX_SUFFIX + word.length - stem.length;
  return wholeWord(`${escapeForPattern(stem)}\\p{L}{0,${spare}}`).test(text);
}

// The problem with a sentence, or null when it is fine.
export function checkSentence(
  language: LanguageCode,
  sentence: string,
  word: string,
  forms: string[],
): string | null {
  if (sentence.length < MIN_SENTENCE_LENGTH) {
    return `Write at least ${MIN_SENTENCE_LENGTH} characters.`;
  }
  if (sentence.length > MAX_SENTENCE_LENGTH) {
    return `Keep the sentence under ${MAX_SENTENCE_LENGTH} characters.`;
  }
  if (!usesWord(language, sentence, word, forms)) {
    return `Use "${word}" in the sentence.`;
  }
  return null;
}
