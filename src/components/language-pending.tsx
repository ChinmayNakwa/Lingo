"use client";

import {
  createContext,
  type ReactNode,
  type TransitionStartFunction,
  use,
  useTransition,
} from "react";

type LanguagePending = {
  pending: boolean;
  start: TransitionStartFunction;
};

const Context = createContext<LanguagePending>({
  pending: false,
  start: (callback) => void callback(),
});

// Shares one transition between the language buttons in the header and the
// page below, so the page can show that it is loading the other language.
export function LanguagePendingProvider({ children }: { children: ReactNode }) {
  const [pending, start] = useTransition();
  return <Context value={{ pending, start }}>{children}</Context>;
}

export function useLanguagePending() {
  return use(Context);
}

// Dims the page and keeps it out of reach while the other language loads.
export function LanguagePendingArea({ children }: { children: ReactNode }) {
  const { pending } = useLanguagePending();
  return (
    <div
      inert={pending}
      className={`transition-opacity motion-reduce:transition-none ${pending ? "opacity-50" : ""}`}
    >
      {children}
    </div>
  );
}
