import { useState } from "react";

export function usePersistentBooleanState(key: string, fallback: boolean) {
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return fallback;
    const storedValue = window.localStorage.getItem(key);
    if (storedValue === "true") return true;
    if (storedValue === "false") return false;
    return fallback;
  });

  const setPersistentValue = (
    nextValue: boolean | ((currentValue: boolean) => boolean),
  ) => {
    setValue((currentValue) => {
      const resolvedValue =
        typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
      window.localStorage.setItem(key, String(resolvedValue));
      return resolvedValue;
    });
  };

  return [value, setPersistentValue] as const;
}
