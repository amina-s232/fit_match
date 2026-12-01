import { useCallback, useState } from "react";

// Wraps an async function with loading and error state, so every page
// handles "waiting" and "failed" the same way.
export function useAction(action) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(
    async (...args) => {
      setLoading(true);
      setError("");
      try {
        return await action(...args);
      } catch (err) {
        setError(err.message || "Something went wrong");
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    [action],
  );

  return { run, loading, error, setError };
}
