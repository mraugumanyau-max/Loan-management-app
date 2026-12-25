import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth";

// Loads data from a protected API route. Usage in any page:
//   const { data, error, loading } = useFetch("/me/profile");
export default function useFetch(path) {
  const { token } = useAuth();

  const [data, setData] = useState(null); // the result, once it arrives
  const [error, setError] = useState(""); // an error message, if it fails
  const [loading, setLoading] = useState(true); // true until we hear back

  useEffect(() => {
    // If the page closes before the answer arrives, ignore the answer
    let cancelled = false;

    apiRequest(path, token)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // React calls this "clean-up" function when the page closes
    return () => {
      cancelled = true;
    };
  }, [path, token]);

  return { data, error, loading };
}