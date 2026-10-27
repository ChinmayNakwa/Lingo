import Link from "next/link";
import { points } from "@/lib/points";
import { streak } from "@/lib/streak";
import { getTimeZone } from "@/lib/time-zone";
import { getMyActiveWords, getMyWords } from "@/lib/words";

export async function Hud() {
  const [words, active, timeZone] = await Promise.all([
    getMyWords(),
    getMyActiveWords(),
    getTimeZone(),
  ]);
  const now = new Date();
  // Review works in the active language, so only its due words count here.
  const due = active.words.filter((item) => item.due).length;
  // A day counts when a word was saved or a sentence was written.
  const days = streak(
    words.flatMap((item) =>
      item.learnedAt ? [item.addedAt, item.learnedAt] : [item.addedAt],
    ),
    now,
    timeZone,
  );

  return (
    <>
      {due > 0 && (
        <Link href="/review" className="chip bg-grape text-card">
          {due} due
        </Link>
      )}
      {days > 0 && <span className="chip bg-coral">{days} day streak</span>}
      <span className="chip bg-sun">{points(words)} points</span>
      <span className="chip">
        {words.length} {words.length === 1 ? "word" : "words"}
      </span>
    </>
  );
}
