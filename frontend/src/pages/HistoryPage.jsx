import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import * as api from "../api";
import ConfidenceBadge from "../components/ConfidenceBadge.jsx";
import { useAction } from "../hooks.js";

const PAGE_SIZE = 10;

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [firstLoad, setFirstLoad] = useState(true);
  const [loadError, setLoadError] = useState("");
  const more = useAction(api.listRecommendations);

  useEffect(() => {
    let cancelled = false;
    api
      .listRecommendations(PAGE_SIZE, 0)
      .then((page) => {
        if (cancelled) return;
        setItems(page);
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message);
      })
      .finally(() => {
        if (!cancelled) setFirstLoad(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadMore() {
    const page = await more.run(PAGE_SIZE, items.length);
    if (page) {
      setItems((current) => [...current, ...page]);
      setHasMore(page.length === PAGE_SIZE);
    }
  }

  if (firstLoad) return <p className="center">Loading…</p>;

  return (
    <>
      <h1>History</h1>

      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}

      {!loadError && items.length === 0 && (
        <p>
          Nothing here yet. <Link to="/">Check a size chart</Link> to get started.
        </p>
      )}

      <ul className="history">
        {items.map((item) => (
          <li key={item.id} className="card">
            <div className="row">
              <strong>
                {item.recommended_size === null ? "No recommendation" : `Size ${item.recommended_size}`}
              </strong>
              <ConfidenceBadge level={item.confidence} />
            </div>
            <p className="muted">
              Chart #{item.chart_id} · {new Date(item.created_at).toLocaleString()}
            </p>
            <details>
              <summary>Why</summary>
              <ul>
                {item.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>

      {more.error && (
        <p role="alert" className="error">
          {more.error}
        </p>
      )}
      {hasMore && (
        <button type="button" onClick={loadMore} disabled={more.loading}>
          {more.loading ? "Loading…" : "Load more"}
        </button>
      )}
    </>
  );
}
