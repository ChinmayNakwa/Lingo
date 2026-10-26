"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { isLanguage, LANGUAGE_COOKIE } from "@/lib/languages";

const ONE_YEAR = 60 * 60 * 24 * 365;

export async function setLanguage(formData: FormData) {
  const code = formData.get("language");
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
