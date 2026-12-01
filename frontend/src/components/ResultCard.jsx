import ConfidenceBadge from "./ConfidenceBadge.jsx";

const HEADLINES = {
  high: (size) => `Order size ${size}`,
  medium: (size) => `${size} is the best guess`,
  low: (size) => `Closest size: ${size}. Read the reasons before you order`,
};

export default function ResultCard({ result }) {
  const { recommended_size: size, confidence, reasons } = result;
  const headline =
    size === null
      ? "No recommendation for this chart"
      : (HEADLINES[confidence] ?? HEADLINES.low)(size);

  return (
    <section className="card result" aria-live="polite">
      <h2>{headline}</h2>
      <ConfidenceBadge level={confidence} />
      <h3>Why</h3>
      <ul>
        {reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </section>
  );
}
