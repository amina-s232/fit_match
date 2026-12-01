const LABELS = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
};

// The text carries the meaning. Colour is only a hint, so it works without seeing colour.
export default function ConfidenceBadge({ level }) {
  return <span className={`badge badge-${level}`}>{LABELS[level] ?? level}</span>;
}
