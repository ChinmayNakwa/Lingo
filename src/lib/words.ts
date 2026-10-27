import "server-only";
import { cache } from "react";
import { getLanguage } from "./active-language";
import { requireUser } from "./auth";
import {
  fetchDefinition,
  lookupCandidates,
  type DictionaryEntry,
} from "./dictionary";
import type { Gender, LanguageCode } from "./languages";
import { grade, isDue, type Review } from "./review";
import { createAdminClient } from "./supabase/admin";
import type { Meaning } from "./supabase/database.types";

export type SavedWord = {
  wordId: number;
  language: LanguageCode;
  word: string;
  gloss: string;
  partOfSpeech: string;
  // Of the first meaning, the one the gloss comes from.
  gender: Gender | undefined;
  synonyms: string[];
  addedAt: string;
  // When the user first wrote a sentence for it; null until then.
  learnedAt: string | null;
  review: Review;
  // Whether it was due for review when the list was loaded.
  due: boolean;
};

export type WordDetail = {
  wordId: number;
  language: LanguageCode;
  word: string;
  phonetic: string | null;
  audioUrl: string | null;
  meanings: Meaning[];
  note: string | null;
  source: string | null;
  addedAt: string;
  review: Review;
};

// The saved word keeps the dictionary's spelling, so "hund" is saved as "Hund".
export type SaveResult =
  | { status: "saved"; word: string }
  | { status: "not-found" | "unreachable" | "failed" };

// Finds the word in the shared cache or the dictionary, trying each spelling
// in turn, and adds it to the user's list.
export async function saveWord(
  language: LanguageCode,
  word: string,
): Promise<SaveResult> {
  const { supabase, userId } = await requireUser();
  const candidates = lookupCandidates(language, word);

  const { data: cached } = await supabase
    .from("words")
    .select("id, word")
    .eq("language", language)
    .in("word", candidates);
  const hit = candidates
    .map((candidate) => cached?.find((row) => row.word === candidate))
    .find((row) => row !== undefined);
  let wordId = hit?.id;
  let spelled = hit?.word ?? word;

  if (wordId === undefined) {
    let entry: DictionaryEntry | null = null;
    try {
      for (const candidate of candidates) {
        entry = await fetchDefinition(language, candidate);
        if (entry) break;
      }
    } catch (error) {
      console.error("Dictionary lookup failed", error);
      return { status: "unreachable" };
    }
    if (!entry) {
      return { status: "not-found" };
    }

    const { data, error } = await createAdminClient()
      .from("words")
      .upsert(entry, { onConflict: "language,word" })
      .select("id")
      .single();
    if (error) {
      console.error("Caching the word failed", error);
      return { status: "failed" };
    }
    wordId = data.id;
    spelled = entry.word;
  }

  const { error } = await supabase
    .from("user_words")
    .upsert(
      { user_id: userId, word_id: wordId },
      { onConflict: "user_id,word_id", ignoreDuplicates: true },
    );
  if (error) {
    console.error("Saving the word failed", error);
    return { status: "failed" };
  }
  return { status: "saved", word: spelled };
}

export const getMyWords = cache(async (): Promise<SavedWord[]> => {
  const { supabase, userId } = await requireUser();

  const [saved, sentences] = await Promise.all([
    supabase
      .from("user_words")
      .select(
        "word_id, created_at, review_box, lapses, next_review_at, last_reviewed_at, words(language, word, meanings)",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("sentences")
      .select("word_id, created_at")
      .eq("user_id", userId),
  ]);
  const error = saved.error ?? sentences.error;
  if (error) {
    throw new Error(`Couldn't load your words: ${error.message}`);
  }

  const learnedAt = new Map(
    sentences.data?.map((row) => [row.word_id, row.created_at]),
  );
  const now = new Date();
  return (saved.data ?? []).map((row) => {
    const first = row.words.meanings[0];
    return {
      wordId: row.word_id,
      language: row.words.language,
      word: row.words.word,
      gloss: first?.definitions[0]?.definition ?? "",
      partOfSpeech: first?.partOfSpeech ?? "",
      gender: first?.gender,
      synonyms: first?.synonyms ?? [],
      addedAt: row.created_at,
      learnedAt: learnedAt.get(row.word_id) ?? null,
      review: {
        box: row.review_box,
        lapses: row.lapses,
        nextReviewAt: row.next_review_at,
        lastReviewedAt: row.last_reviewed_at,
      },
      due: isDue({ nextReviewAt: row.next_review_at }, now),
    };
  });
});

// The user's words in the language they are working in. Streaks, points and
// the activity grid use getMyWords(), which counts every language.
export async function getMyActiveWords(): Promise<{
  language: LanguageCode;
  words: SavedWord[];
}> {
  const [words, language] = await Promise.all([getMyWords(), getLanguage()]);
  return {
    language,
    words: words.filter((item) => item.language === language),
  };
}

export async function getMyWord(
  language: LanguageCode,
  word: string,
): Promise<WordDetail | null> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("user_words")
    .select(
      "word_id, note, source, created_at, review_box, lapses, next_review_at, last_reviewed_at, words!inner(language, word, phonetic, audio_url, meanings)",
    )
    .eq("user_id", userId)
    .eq("words.language", language)
    .eq("words.word", word)
    .maybeSingle();
  if (error) {
    throw new Error(`Couldn't load "${word}": ${error.message}`);
  }
  if (!data) {
    return null;
  }

  return {
    wordId: data.word_id,
    language: data.words.language,
    word: data.words.word,
    phonetic: data.words.phonetic,
    audioUrl: data.words.audio_url,
    meanings: data.words.meanings,
    note: data.note,
    source: data.source,
    addedAt: data.created_at,
    review: {
      box: data.review_box,
      lapses: data.lapses,
      nextReviewAt: data.next_review_at,
      lastReviewedAt: data.last_reviewed_at,
    },
  };
}

export async function updateNote(
  wordId: number,
  note: string | null,
  source: string | null,
): Promise<boolean> {
  const { supabase, userId } = await requireUser();

  const { error } = await supabase
    .from("user_words")
    .update({ note, source })
    .eq("user_id", userId)
    .eq("word_id", wordId);
  if (error) {
    console.error("Saving the note failed", error);
  }
  return !error;
}

export async function removeWord(wordId: number): Promise<boolean> {
  const { supabase, userId } = await requireUser();

  const { error } = await supabase
    .from("user_words")
    .delete()
    .eq("user_id", userId)
    .eq("word_id", wordId);
  if (error) {
    console.error("Removing the word failed", error);
  }
  return !error;
}

// Grades a due word. A word that is not due is left alone, so a repeated
// request cannot move it twice.
export async function recordReview(
  wordId: number,
  remembered: boolean,
): Promise<boolean> {
  const { supabase, userId } = await requireUser();

  const { data, error } = await supabase
    .from("user_words")
    .select("review_box, lapses, next_review_at")
    .eq("user_id", userId)
    .eq("word_id", wordId)
    .maybeSingle();
  if (error || !data) {
    return false;
  }

  const now = new Date();
  if (!isDue({ nextReviewAt: data.next_review_at }, now)) {
    return true;
  }

  const next = grade(
    { box: data.review_box, lapses: data.lapses },
    remembered,
    now,
  );
  const { error: failure } = await supabase
    .from("user_words")
    .update({
      review_box: next.box,
      lapses: next.lapses,
      next_review_at: next.nextReviewAt,
      last_reviewed_at: next.lastReviewedAt,
    })
    .eq("user_id", userId)
    .eq("word_id", wordId);
  if (failure) {
    console.error("Saving the review failed", failure);
  }
  return !failure;
}
