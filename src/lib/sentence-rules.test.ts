import { describe, expect, it } from "vitest";
import { normalise } from "./dictionary";
import ankommen from "./fixtures/de-ankommen.json";
import { checkSentence, usesWord } from "./sentence-rules";

describe("usesWord", () => {
  it("finds the word whatever the case or punctuation", () => {
    expect(usesWord("en", "Laconic, as ever.", "laconic", [])).toBe(true);
    expect(usesWord("en", "She called him “laconic”.", "laconic", [])).toBe(
      true,
    );
  });

  it("accepts a different ending", () => {
    expect(usesWord("en", "He answered laconically.", "laconic", [])).toBe(
      true,
    );
    expect(usesWord("en", "They kept arguing.", "argue", [])).toBe(true);
    expect(usesWord("en", "She smiled happily.", "happy", [])).toBe(true);
    expect(usesWord("en", "He runs every day.", "run", [])).toBe(true);
  });

  it("accepts an irregular form only when the dictionary lists it", () => {
    expect(usesWord("en", "She ran home.", "run", ["runs", "ran"])).toBe(true);
    expect(usesWord("en", "She ran home.", "run", [])).toBe(false);
  });

  it("rejects a word that only starts the same way", () => {
    expect(usesWord("en", "What a catastrophe.", "cat", [])).toBe(false);
    expect(usesWord("en", "That was good.", "go", [])).toBe(false);
  });

  it("rejects the word inside another word", () => {
    expect(usesWord("en", "The uncanny valley.", "can", [])).toBe(false);
  });

  it("handles phrases, apostrophes and hyphens", () => {
    expect(usesWord("en", "An  ad hoc fix.", "ad hoc", [])).toBe(true);
    expect(usesWord("en", "It’s five o’clock.", "o'clock", [])).toBe(true);
    expect(usesWord("en", "Good for my well-being.", "well-being", [])).toBe(
      true,
    );
    expect(usesWord("en", "An ad for hoc.", "ad hoc", [])).toBe(false);
  });
});

describe("usesWord for German", () => {
  // The forms saved for "ankommen", as the dictionary gives them.
  const forms = normalise("de", "ankommen", ankommen)?.forms ?? [];
  const hund = ["Hundes", "Hunds", "Hunde", "Hunden"];

  it("finds capitalised nouns anywhere in the sentence", () => {
    expect(usesWord("de", "Der Hund bellt laut.", "Hund", hund)).toBe(true);
    expect(usesWord("de", "ich mag den hund.", "Hund", hund)).toBe(true);
    expect(usesWord("de", "Die Hunde bellen.", "Hund", hund)).toBe(true);
  });

  it("treats umlauts and ß as letters", () => {
    expect(usesWord("de", "Das Mädchen lacht.", "Mädchen", [])).toBe(true);
    expect(usesWord("de", "Die Straße ist lang.", "Straße", [])).toBe(true);
    expect(usesWord("de", "Meine Brüder lachen.", "der", [])).toBe(false);
  });

  it("accepts a separable verb split across the sentence", () => {
    const sentence = "Ich komme morgen um acht an.";
    expect(usesWord("de", sentence, "ankommen", forms)).toBe(true);
    expect(usesWord("de", "Wann kam der Zug an?", "ankommen", forms)).toBe(
      true,
    );
    expect(usesWord("de", "Komm bitte pünktlich an!", "ankommen", forms)).toBe(
      true,
    );
  });

  it("accepts the joined forms", () => {
    expect(
      usesWord("de", "Ich weiß, dass er heute ankommt.", "ankommen", forms),
    ).toBe(true);
    expect(usesWord("de", "Wir sind gut angekommen.", "ankommen", forms)).toBe(
      true,
    );
  });

  it("needs the particle after the verb", () => {
    expect(usesWord("de", "Ich komme morgen.", "ankommen", forms)).toBe(false);
    expect(usesWord("de", "An der Tür komme ich.", "ankommen", forms)).toBe(
      false,
    );
  });

  it("does not guess endings the dictionary did not list", () => {
    expect(usesWord("de", "Der Hunde bellt.", "Hund", [])).toBe(false);
  });
});

describe("checkSentence", () => {
  it("passes a good sentence", () => {
    expect(
      checkSentence("en", "His reply was laconic.", "laconic", []),
    ).toBeNull();
  });

  it("asks for more when it is too short", () => {
    expect(checkSentence("en", "Laconic.", "laconic", [])).toMatch(
      /at least 10/,
    );
  });

  it("rejects one that is too long", () => {
    const long = `laconic ${"a".repeat(280)}`;
    expect(checkSentence("en", long, "laconic", [])).toMatch(/under 280/);
  });

  it("asks for the word when it is missing", () => {
    expect(checkSentence("en", "His reply was short.", "laconic", [])).toBe(
      'Use "laconic" in the sentence.',
    );
  });
});
