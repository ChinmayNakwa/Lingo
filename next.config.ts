import type { NextConfig } from "next";
import { LANGUAGES } from "./src/lib/languages";

// Word pages used to live at /words/<word>, before there was more than one
// language. Anything there that is not a language code is an English word.
const notALanguage = LANGUAGES.map((language) => `${language.code}$`).join(
  "|",
);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      {
        source: `/words/:word((?!${notALanguage})[^/]+)`,
        destination: "/words/en/:word",
        permanent: false,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
