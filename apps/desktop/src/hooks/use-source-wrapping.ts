import { useEffect, useSyncExternalStore } from "react";

import {
  createBooleanPreference,
  createSourceWrappingPreference,
} from "@/client/source-wrapping-store";
import { electrobun } from "@/lib/electrobun";

const unavailable = () => Promise.reject(Error("RPC_UNAVAILABLE"));
const wrapping = createSourceWrappingPreference({
  load: () =>
    electrobun.rpc?.request.getSourceWrapping({}, { maxRequestTime: 4000 }) ??
    unavailable(),
  save: (enabled) =>
    electrobun.rpc?.request.setSourceWrapping(
      { enabled },
      { maxRequestTime: 4000 }
    ) ?? unavailable(),
});
const numbers = createBooleanPreference(
  {
    load: () =>
      electrobun.rpc?.request.getFenceNumbers({}, { maxRequestTime: 4000 }) ??
      unavailable(),
    save: (enabled) =>
      electrobun.rpc?.request.setFenceNumbers(
        { enabled },
        { maxRequestTime: 4000 }
      ) ?? unavailable(),
  },
  false,
  "代码块行号"
);

const loaded = new Set<typeof wrapping>();
function usePreference(preference: typeof wrapping) {
  const state = useSyncExternalStore(
    preference.subscribe,
    preference.getSnapshot
  );
  useEffect(() => {
    if (!loaded.has(preference)) {
      loaded.add(preference);
      void preference.load();
    }
  }, [preference]);
  return { ...state, change: preference.change, retry: preference.load };
}

export const useSourceWrapping = () => usePreference(wrapping);
export const useFenceNumbers = () => usePreference(numbers);
