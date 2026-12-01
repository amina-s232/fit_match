import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import * as api from "../api";
import ChartTable from "../components/ChartTable.jsx";
import ResultCard from "../components/ResultCard.jsx";
import { useAction } from "../hooks.js";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_MB = 5; // keep in sync with MAX_UPLOAD_MB in the backend settings

export default function CheckPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [site, setSite] = useState("");
  const [fileError, setFileError] = useState("");
  const [chart, setChart] = useState(null); // the ChartOut the API returned
  const [result, setResult] = useState(null);
  const [hasMeasurements, setHasMeasurements] = useState(null); // null = not known yet
  const previewRef = useRef("");

  const upload = useAction(api.uploadChart);
  const recommend = useAction(api.recommend);

  useEffect(() => {
    let cancelled = false;
    api
      .getMeasurements()
      .then((measurements) => {
        if (!cancelled) setHasMeasurements(Boolean(measurements));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Release the preview image from memory when the page closes.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function handleFileChange(event) {
    const picked = event.target.files?.[0] ?? null;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setChart(null);
    setResult(null);
    setFileError("");

    if (picked && !ALLOWED_TYPES.includes(picked.type)) {
      setFile(null);
      setPreview("");
      setFileError("Choose a PNG, JPEG or WebP image.");
      return;
    }
    if (picked && picked.size > MAX_MB * 1024 * 1024) {
      setFile(null);
      setPreview("");
      setFileError(`The image is larger than ${MAX_MB} MB.`);
      return;
    }
    if (picked) previewRef.current = URL.createObjectURL(picked);
    setFile(picked);
    setPreview(previewRef.current);
  }

  async function handleRead(event) {
    event.preventDefault();
    if (!file) {
      setFileError("Choose a size chart image first.");
      return;
    }
    setResult(null);
    const data = await upload.run(file, site.trim());
    if (data) setChart(data);
  }

  async function handleRecommend() {
    const data = await recommend.run(chart.id);
    if (data) setResult(data);
  }

  return (
    <>
      <h1>Find my size</h1>
      <p className="muted">
        Take a screenshot of the shop&apos;s size chart and upload it. Reading it can take a few
        seconds.
      </p>

      {hasMeasurements === false && (
        <p className="notice" role="status">
          You have not saved your measurements yet. <Link to="/profile">Add them first</Link>.
        </p>
      )}

      <form className="card" onSubmit={handleRead}>
        <label htmlFor="chart-file">Size chart image</label>
        <input id="chart-file" type="file" accept={ALLOWED_TYPES.join(",")} onChange={handleFileChange} />
        {preview && <img className="preview" src={preview} alt="Preview of the chosen size chart" />}

        <label htmlFor="site">Shop name (optional)</label>
        <input id="site" maxLength={100} value={site} onChange={(event) => setSite(event.target.value)} />

        {(fileError || upload.error) && (
          <p role="alert" className="error">
            {fileError || upload.error}
          </p>
        )}

        <button type="submit" disabled={upload.loading}>
          {upload.loading ? "Reading the chart…" : "Read the chart"}
        </button>
      </form>

      {chart && (
        <section className="card" aria-label="What was read from your image">
          <h2>What I read from your chart</h2>
          <p className="muted">
            Compare this with the shop&apos;s chart. If a number is wrong, the recommendation will be
            wrong too, so upload a clearer image instead of trusting it.
          </p>
          <ChartTable chart={chart.chart} />

          {recommend.error && (
            <p role="alert" className="error">
              {recommend.error}
            </p>
          )}
          <button type="button" onClick={handleRecommend} disabled={recommend.loading || hasMeasurements === false}>
            {recommend.loading ? "Working it out…" : "Get my size"}
          </button>
        </section>
      )}

      {result && <ResultCard result={result} />}
    </>
  );
}
