import { useEffect, useState } from "react";

import * as api from "../api";
import { useAction } from "../hooks.js";

const FIELDS = [
  { key: "chest", label: "Chest" },
  { key: "waist", label: "Waist" },
  { key: "hip", label: "Hip" },
];

// Turns the text in a box into a number, or an error message. Empty means "not saved".
// The limits match the API (more than 20 and less than 250 cm).
function parseField(label, text) {
  const trimmed = text.trim();
  if (trimmed === "") return { value: null };
  const number = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(number) || number <= 20 || number >= 250) {
    return { error: `${label} must be a number between 20 and 250 cm.` };
  }
  return { value: number };
}

export default function ProfilePage() {
  const [values, setValues] = useState({ chest: "", waist: "", hip: "" });
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const save = useAction(api.saveMeasurements);

  useEffect(() => {
    let cancelled = false;
    api
      .getMeasurements()
      .then((measurements) => {
        if (cancelled) return;
        if (measurements) {
          setValues({
            chest: measurements.chest ?? "",
            waist: measurements.waist ?? "",
            hip: measurements.hip ?? "",
          });
        }
        setLoaded(true);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(error.message);
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleChange(key, text) {
    setValues((current) => ({ ...current, [key]: text }));
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    setSaved(false);

    const parsed = {};
    for (const { key, label } of FIELDS) {
      const result = parseField(label, String(values[key]));
      if (result.error) {
        setFormError(result.error);
        return;
      }
      parsed[key] = result.value;
    }
    if (FIELDS.every(({ key }) => parsed[key] === null)) {
      setFormError("Enter at least one measurement.");
      return;
    }

    const response = await save.run(parsed);
    if (response) setSaved(true);
  }

  if (!loaded) return <p className="center">Loading…</p>;

  return (
    <>
      <h1>My measurements</h1>
      <p className="muted">
        Measure your body, not a garment, in centimetres. Measure twice and use the average.
      </p>
      <ul className="hint-list">
        <li>Chest: around the fullest part, under the armpits.</li>
        <li>Waist: around the narrowest part of your torso.</li>
        <li>Hip: around the fullest part of your hips.</li>
      </ul>

      {loadError && (
        <p role="alert" className="error">
          Could not load your saved measurements: {loadError}
        </p>
      )}

      <form className="card" onSubmit={handleSubmit} noValidate>
        {FIELDS.map(({ key, label }) => (
          <div key={key}>
            <label htmlFor={key}>{label} (cm)</label>
            <input
              id={key}
              inputMode="decimal"
              autoComplete="off"
              value={values[key]}
              onChange={(event) => handleChange(key, event.target.value)}
            />
          </div>
        ))}

        {(formError || save.error) && (
          <p role="alert" className="error">
            {formError || save.error}
          </p>
        )}
        {saved && (
          <p role="status" className="success">
            Saved.
          </p>
        )}

        <button type="submit" disabled={save.loading}>
          {save.loading ? "Saving…" : "Save measurements"}
        </button>
      </form>
    </>
  );
}
