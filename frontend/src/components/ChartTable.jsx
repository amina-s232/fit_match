const BASIS = {
  body: "body measurements",
  garment: "garment measurements",
  unknown: "basis not stated",
};

// Shows what the chart reader extracted, so the user can compare it with the shop's chart.
export default function ChartTable({ chart }) {
  const columns = [];
  for (const row of chart.sizes) {
    for (const name of Object.keys(row.measurements)) {
      if (!columns.includes(name)) columns.push(name);
    }
  }
  const unit = chart.unit === "unknown" ? "unit not stated" : chart.unit;

  return (
    <div className="table-wrap">
      <table>
        <caption>
          {chart.garment_type} · {unit} · {BASIS[chart.measurement_basis]}
        </caption>
        <thead>
          <tr>
            <th scope="col">Size</th>
            {columns.map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chart.sizes.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {columns.map((name) => (
                <td key={name}>{row.measurements[name] ?? "–"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
