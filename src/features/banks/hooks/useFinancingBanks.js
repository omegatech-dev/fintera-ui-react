import { useCallback, useEffect, useState } from "react";
import {
  clearBanksCache,
  financingBanksApi,
  readBanksCache,
} from "../api";

const makeInitialState = (activeOnly, enabled) => {
  const cached = enabled ? readBanksCache({ activeOnly }) : null;
  if (cached) {
    return { banks: cached, status: "ready", error: null };
  }
  return {
    banks: [],
    status: enabled ? "loading" : "idle",
    error: null,
  };
};

/**
 * Loads the financing bank registry.
 *
 * `activeOnly` uses the public listing, which returns active banks only and is
 * safe for sellers and customers. When the request fails the last known list
 * (normally empty) is kept and `retry` re-runs it, so the wizard can show the
 * error inside the bank section while direct and cash keep working.
 */
export function useFinancingBanks({ activeOnly = false, enabled = true } = {}) {
  const [state, setState] = useState(() =>
    makeInitialState(activeOnly, enabled)
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState((current) => ({ ...current, status: "idle", error: null }));
      return undefined;
    }

    let active = true;
    const cached = attempt === 0 ? readBanksCache({ activeOnly }) : null;
    if (cached) {
      setState({ banks: cached, status: "ready", error: null });
      return undefined;
    }

    setState((current) => ({ ...current, status: "loading", error: null }));

    const request = activeOnly
      ? financingBanksApi.listPublic()
      : financingBanksApi.list();

    request
      .then((banks) => {
        if (!active) return;
        setState({ banks, status: "ready", error: null });
      })
      .catch((error) => {
        if (!active) return;
        setState((current) => ({
          ...current,
          status: "error",
          error,
        }));
      });

    return () => {
      active = false;
    };
  }, [activeOnly, attempt, enabled]);

  const retry = useCallback(() => {
    clearBanksCache();
    setAttempt((value) => value + 1);
  }, []);

  const refresh = useCallback(() => {
    clearBanksCache();
    setAttempt((value) => value + 1);
  }, []);

  return {
    ...state,
    loading: state.status === "loading",
    isEmpty: state.status === "ready" && state.banks.length === 0,
    retry,
    refresh,
  };
}

export default useFinancingBanks;
