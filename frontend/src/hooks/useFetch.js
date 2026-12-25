import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth";

// Loads data from a protected API route. Usage in any page:
//   const { data, error, loading, reload } = useFetch("/borrowers?skip=0&limit=20");
export default function useFetch(path) {
  const { token } = useAuth();

  // We remember WHICH path the data belongs to, so we know when it's out of date
  const [result, setResult] = useState({ path: null, data: null, error: "" });

  // Increasing this number makes the effect below run again (= reload)
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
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

  // Still loading if we have no result yet for THIS path
  const loading = result.path !== path;

  return {
    data: loading ? null : result.data,
    error: loading ? "" : result.error,
    loading,
    reload: () => setReloadCount((count) => count + 1),
  };
}