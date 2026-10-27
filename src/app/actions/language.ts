"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { isLanguage, LANGUAGE_COOKIE } from "@/lib/languages";

const ONE_YEAR = 60 * 60 * 24 * 365;

// Takes the form's data, or the code itself from <LanguageButtons>.
export async function setLanguage(input: FormData | string) {
  const code = typeof input === "string" ? input : input.get("language");
  if (!isLanguage(code)) {
    return;
  }

  (await cookies()).set(LANGUAGE_COOKIE, code, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
    httpOnly: true,
  });
  refresh();
}
