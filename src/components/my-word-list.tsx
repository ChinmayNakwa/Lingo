import { languageOf } from "@/lib/languages";
import { getTimeZone } from "@/lib/time-zone";
import { getMyActiveWords } from "@/lib/words";
import { WordList } from "./word-list";

export async function MyWordList() {
  const [{ language, words }, timeZone] = await Promise.all([
    getMyActiveWords(),
    getTimeZone(),
  ]);
  return (
    <WordList
      words={words}
      timeZone={timeZone}
      label={languageOf(language).label}
    />
  );
}
