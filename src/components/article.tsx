import { articleFor, type Gender, type LanguageCode } from "@/lib/languages";

// "der " before a German noun, quieter than the word itself. Nothing when the
// dictionary gave no gender: an article is never guessed.
export function Article({
  language,
  gender,
}: {
  language: LanguageCode;
  gender: Gender | undefined;
}) {
  const article = articleFor(language, gender);
  return article ? <span className="text-ink/75">{article} </span> : null;
}
