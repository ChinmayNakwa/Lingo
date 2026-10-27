import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanQuery,
  isOnlyForms,
  lookUp,
  lookupCandidates,
  normalise,
  pickSuggestions,
} from "./dictionary";
import ankommen from "./fixtures/de-ankommen.json";
import hund from "./fixtures/de-hund.json";
import see from "./fixtures/de-see.json";

describe("cleanQuery", () => {
  it("lowercases and trims", () => {
    expect(cleanQuery("en", "  Laconic ")).toBe("laconic");
  });

  it("keeps hyphens, apostrophes and single spaces", () => {
    expect(cleanQuery("en", "well-being")).toBe("well-being");
    expect(cleanQuery("en", "o'clock")).toBe("o'clock");
    expect(cleanQuery("en", "ad   hoc")).toBe("ad hoc");
  });

  it("rejects empty, numeric and overlong input", () => {
    expect(cleanQuery("en", "")).toBeNull();
    expect(cleanQuery("en", "42")).toBeNull();
    expect(cleanQuery("en", "a".repeat(51))).toBeNull();
  });
});

describe("normalise", () => {
  it("merges entries by part of speech and caps definitions", () => {
    const entry = normalise("en", "run", {
      entries: [
        {
          partOfSpeech: "verb",
          pronunciations: [{ text: "/rʌn/" }],
          senses: [
            { definition: "one", examples: ["I run."] },
            { definition: "two" },
          ],
        },
        {
          partOfSpeech: "verb",
          senses: [{ definition: "three" }, { definition: "four" }],
        },
        { partOfSpeech: "noun", senses: [{ definition: "a jog" }] },
      ],
    });

    expect(entry?.phonetic).toBe("/rʌn/");
    expect(entry?.meanings.map((meaning) => meaning.partOfSpeech)).toEqual([
      "verb",
      "noun",
    ]);
    expect(entry?.meanings[0].definitions).toEqual([
      { definition: "one", example: "I run." },
      { definition: "two" },
      { definition: "three" },
    ]);
  });

  it("dedupes and caps synonyms from both levels", () => {
    const entry = normalise("en", "big", {
      entries: [
        {
          partOfSpeech: "adjective",
          synonyms: ["large", "huge", "vast", "giant", "great", "grand"],
          senses: [{ definition: "of great size", synonyms: ["large", "tall"] }],
        },
      ],
    });

    expect(entry?.meanings[0].synonyms).toEqual([
      "large",
      "tall",
      "huge",
      "vast",
      "giant",
      "great",
    ]);
  });

  it("picks the first pronunciation and skips related-word notes", () => {
    const entry = normalise("en", "laconic", {
      entries: [
        {
          partOfSpeech: "adjective",
          pronunciations: [{ text: "/ləˈkɒnɪk/" }, { text: "/ləˈkɑnɪk/" }],
          synonyms: ["brief"],
          senses: [
            {
              definition: "using few words",
              examples: ["Near-synonym: brief", "A laconic reply."],
              synonyms: ["terse"],
            },
            { definition: "of a speaker, concise", examples: ["Synonyms: curt, terse"] },
          ],
        },
      ],
    });

    expect(entry).toEqual({
      language: "en",
      word: "laconic",
      phonetic: "/ləˈkɒnɪk/",
      meanings: [
        {
          partOfSpeech: "adjective",
          definitions: [
            { definition: "using few words", example: "A laconic reply." },
            { definition: "of a speaker, concise" },
          ],
          synonyms: ["terse", "brief"],
        },
      ],
      forms: [],
    });
  });

  it("keeps inflected forms and drops table markup and the word itself", () => {
    const entry = normalise("en", "run", {
      entries: [
        {
          partOfSpeech: "verb",
          forms: [
            { word: "runs", tags: ["present"] },
            { word: "Ran", tags: ["past"] },
            { word: "run", tags: ["participle"] },
            { word: "no-table-tags", tags: ["table-tags"] },
            { word: "glossary", tags: ["inflection-template"] },
            { word: "ran", tags: ["past", "plural"] },
            {},
          ],
          senses: [{ definition: "to move fast" }],
        },
        {
          partOfSpeech: "noun",
          forms: [{ word: "runs", tags: ["plural"] }],
          senses: [{ definition: "a jog" }],
        },
      ],
    });

    expect(entry?.forms).toEqual(["runs", "ran"]);
  });

  it("returns null when nothing has a definition", () => {
    expect(normalise("en", "zzz", { entries: [{ partOfSpeech: "noun" }] })).toBeNull();
    expect(normalise("en", "zzz", { entries: [] })).toBeNull();
    expect(normalise("en", "zzz", {})).toBeNull();
  });
});

describe("cleanQuery for German", () => {
  it("keeps capitals, umlauts and ß", () => {
    expect(cleanQuery("de", " Mädchen ")).toBe("Mädchen");
    expect(cleanQuery("de", "Straße")).toBe("Straße");
    expect(cleanQuery("de", "zu   Hause")).toBe("zu Hause");
  });

  it("joins a letter and a separate umlaut mark", () => {
    expect(cleanQuery("de", "Mädchen")).toBe("Mädchen");
  });

  it("still rejects digits", () => {
    expect(cleanQuery("de", "Hunde4")).toBeNull();
  });

  it("lets English words have accents too", () => {
    expect(cleanQuery("en", "Café")).toBe("café");
  });
});

describe("lookupCandidates", () => {
  it("tries German as typed, then lowercase, then capitalised", () => {
    expect(lookupCandidates("de", "hund")).toEqual(["hund", "Hund"]);
    expect(lookupCandidates("de", "Hund")).toEqual(["Hund", "hund"]);
    expect(lookupCandidates("de", "HUND")).toEqual(["HUND", "hund", "Hund"]);
    expect(lookupCandidates("de", "über")).toEqual(["über", "Über"]);
  });

  it("tries English once", () => {
    expect(lookupCandidates("en", "run")).toEqual(["run"]);
  });
});

describe("normalise for German", () => {
  it("reads the gender of a noun and keeps the dictionary's spelling", () => {
    const entry = normalise("de", "hund", hund);

    expect(entry?.language).toBe("de");
    expect(entry?.word).toBe("Hund");
    expect(entry?.phonetic).toBe("/hʊnt/");
    expect(entry?.meanings[0]).toMatchObject({
      partOfSpeech: "noun",
      gender: "masculine",
    });
    expect(entry?.meanings[0].definitions[0].definition).toBe("dog, hound");
  });

  it("ignores a dictionary spelling of a different word", () => {
    expect(normalise("de", "Hund", { ...hund, word: "Katze" })?.word).toBe(
      "Hund",
    );
  });

  it("keeps inflections and drops variants, diminutives and markup", () => {
    const forms = normalise("de", "Hund", hund)?.forms ?? [];

    expect(forms).toEqual(
      expect.arrayContaining(["Hundes", "Hunds", "Hunde", "Hunden"]),
    );
    for (const dropped of [
      "Hund",
      "Hünde",
      "Hündin",
      "Rüde",
      "Hündchen",
      "Petze",
      "strong",
      "de-ndecl",
    ]) {
      expect(forms).not.toContain(dropped);
    }
  });

  it("keeps nouns of different genders apart", () => {
    const meanings = normalise("de", "See", see)?.meanings ?? [];

    expect(
      meanings.map((meaning) => [meaning.partOfSpeech, meaning.gender]),
    ).toEqual([
      ["noun", "masculine"],
      ["noun", "feminine"],
      ["name", undefined],
    ]);
    expect(meanings[0].definitions[0].definition).toBe("lake");
  });

  it("keeps separable and subordinate verb forms, without auxiliaries", () => {
    const entry = normalise("de", "ankommen", ankommen);
    const forms = entry?.forms ?? [];

    expect(entry?.meanings[0].gender).toBeUndefined();
    expect(forms).toEqual(
      expect.arrayContaining([
        "kommt an",
        "kam an",
        "angekommen",
        "komme an",
        "komm an",
        "ankommt",
        "anzukommen",
      ]),
    );
    for (const dropped of [
      "ankommen",
      "sein",
      "strong",
      "4 strong",
      "de-conj",
      "bin angekommen",
      "werde ankommen",
    ]) {
      expect(forms).not.toContain(dropped);
    }
    expect(forms.length).toBeLessThanOrEqual(60);
  });
});

// "haus" on its own is only the imperative of "hausen".
const hausLower = {
  word: "haus",
  entries: [
    {
      partOfSpeech: "verb",
      senses: [
        {
          definition: "singular imperative of hausen",
          tags: ["form of", "imperative", "singular"],
        },
      ],
    },
  ],
};
const wasserLower = {
  word: "wasser",
  entries: [
    { partOfSpeech: "verb", senses: [{ definition: "inflection of wassern:" }] },
  ],
};
const armLower = {
  word: "arm",
  entries: [
    {
      partOfSpeech: "adjective",
      senses: [{ definition: "poor (having little money)", tags: [] }],
    },
  ],
};
const hausNoun = {
  word: "Haus",
  entries: [
    {
      partOfSpeech: "noun",
      senses: [{ definition: "house, building", tags: ["neuter", "strong"] }],
    },
  ],
};

describe("isOnlyForms", () => {
  it("spots entries that only point at another word", () => {
    expect(isOnlyForms(hausLower)).toBe(true);
    expect(isOnlyForms(wasserLower)).toBe(true);
  });

  it("lets words of their own through", () => {
    expect(isOnlyForms(armLower)).toBe(false);
    expect(isOnlyForms(hausNoun)).toBe(false);
    expect(isOnlyForms(hund)).toBe(false);
    expect(isOnlyForms({ entries: [] })).toBe(false);
  });
});

describe("lookUp", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Answers each spelling with its body, or a 404 when there is none.
  function serve(bodies: Record<string, object>) {
    const fetch = vi.fn(async (url: string) => {
      const word = decodeURIComponent(url.split("/").pop()!);
      const body = bodies[word];
      return body
        ? new Response(JSON.stringify(body))
        : new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("prefers the noun over a form of another word", async () => {
    serve({ haus: hausLower, Haus: hausNoun });
    const entry = await lookUp("de", "haus");
    expect(entry?.word).toBe("Haus");
    expect(entry?.meanings[0].gender).toBe("neuter");
  });

  it("keeps a lowercase word of its own without asking again", async () => {
    const fetch = serve({ arm: armLower, Arm: hausNoun });
    expect((await lookUp("de", "arm"))?.word).toBe("arm");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("falls back to the form when nothing else exists", async () => {
    serve({ wasser: wasserLower });
    expect((await lookUp("de", "wasser"))?.word).toBe("wasser");
  });

  it("gives null when no spelling has an entry", async () => {
    serve({});
    expect(await lookUp("de", "xyz")).toBeNull();
  });
});

describe("pickSuggestions", () => {
  it("drops the original word, bad entries and repeats, and keeps three", () => {
    const results = [
      { word: "definately", score: 9 },
      { word: "Definitely", score: 8 },
      { word: "definitely", score: 7 },
      { word: "route 66", score: 6 },
      { score: 5 },
      { word: "delicately", score: 4 },
      { word: "ice cream", score: 3 },
      { word: "finally", score: 2 },
    ];

    expect(pickSuggestions("definately", results)).toEqual([
      "definitely",
      "delicately",
      "ice cream",
    ]);
  });

  it("gives nothing for an unexpected response", () => {
    expect(pickSuggestions("cat", null)).toEqual([]);
    expect(pickSuggestions("cat", { message: "error" })).toEqual([]);
  });
});
