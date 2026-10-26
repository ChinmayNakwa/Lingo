import { describe, expect, it } from "vitest";
import {
  articleFor,
  DEFAULT_LANGUAGE,
  isLanguage,
  languageOf,
  wordHref,
} from "./languages";

describe("isLanguage", () => {
  it("knows English and German", () => {
    expect(isLanguage("en")).toBe(true);
    expect(isLanguage("de")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isLanguage("fr")).toBe(false);
    expect(isLanguage("EN")).toBe(false);
    expect(isLanguage("")).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });

  it("defaults to a language it knows", () => {
    expect(isLanguage(DEFAULT_LANGUAGE)).toBe(true);
  });
});

describe("languageOf", () => {
  it("keeps English lowercase and lets German nouns be capitalised", () => {
    expect(languageOf("en").lowercase).toBe(true);
    expect(languageOf("de").lowercase).toBe(false);
    expect(languageOf("de").tryCapitalised).toBe(true);
  });
});

describe("articleFor", () => {
  it("gives der, die and das for German nouns", () => {
    expect(articleFor("de", "masculine")).toBe("der");
    expect(articleFor("de", "feminine")).toBe("die");
    expect(articleFor("de", "neuter")).toBe("das");
  });

  it("gives nothing without a gender or for English", () => {
    expect(articleFor("de", undefined)).toBeNull();
    expect(articleFor("en", "masculine")).toBeNull();
  });
});

describe("wordHref", () => {
  it("puts the language before the word", () => {
    expect(wordHref("de", "Hund")).toBe("/words/de/Hund");
    expect(wordHref("de", "Mädchen")).toBe("/words/de/M%C3%A4dchen");
    expect(wordHref("en", "give up")).toBe("/words/en/give%20up");
  });
});
