import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth";

// Loads data from a protected API route. Usage in any page:
//   const { data, error, loading, reload } = useFetch("/borrowers?skip=0&limit=20");
// Pass null as the path to load nothing (yet).
export default function useFetch(path) {
  const { token } = useAuth();

  // We remember WHICH path the data belongs to, so we know when it's out of date
  const [result, setResult] = useState({ path: null, data: null, error: "" });

  // Increasing this number makes the effect below run again (= reload)
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!path) return; // nothing to load yet

    let cancelled = false; // ignore the answer if the page closed in the meantime

    apiRequest(path, token)
      .then((data) => {
        if (!cancelled) setResult({ path, data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setResult({ path, data: null, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [path, token, reloadCount]);

  // Loading = we have a path, but no result for it yet
  const loading = Boolean(path) && result.path !== path;
  const ready = Boolean(path) && !loading;

  return {
    data: ready ? result.data : null,
    error: ready ? result.error : "",
    loading,
    reload: () => setReloadCount((count) => count + 1),
  };
}