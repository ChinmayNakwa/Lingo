"use client";

import { useOptimistic } from "react";
import { setLanguage } from "@/app/actions/language";
import type { LanguageCode } from "@/lib/languages";
import { useLanguagePending } from "./language-pending";

// The EN / DE buttons. The highlight moves at once; the page follows when the
// server has switched. Without JavaScript the form still submits.
export function LanguageButtons({
  active,
  languages,
}: {
  active: LanguageCode;
  languages: { code: LanguageCode; label: string }[];
}) {
  const { pending, start } = useLanguagePending();
  const [shown, setShown] = useOptimistic(active);
  const switching = languages.find((language) => language.code === shown);

  return (
    <form
      action={setLanguage}
      role="group"
      aria-label="Language"
      className="flex items-center rounded-full border-2 border-ink bg-card p-0.5 text-sm font-bold"
    >
      {languages.map((language) => {
        const pressed = language.code === shown;
        return (
          <button
            key={language.code}
            type="submit"
            name="language"
            value={language.code}
            aria-pressed={pressed}
            title={language.label}
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              if (pressed) return;
              start(async () => {
                setShown(language.code);
                await setLanguage(language.code);
              });
            }}
            className={`cursor-pointer rounded-full px-2.5 disabled:cursor-wait ${pressed ? "bg-grape text-card" : ""}`}
          >
            <span aria-hidden="true">{language.code.toUpperCase()}</span>
            <span className="sr-only">{language.label}</span>
          </button>
        );
      })}
      {pending && (
        <span
          aria-hidden="true"
          className="mx-1 size-3.5 rounded-full border-2 border-grape border-t-transparent motion-safe:animate-spin"
        />
      )}
      <span role="status" className="sr-only">
        {pending && switching ? `Switching to ${switching.label}…` : ""}
      </span>
    </form>
  );
}
