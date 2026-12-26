/** Text for one cell. A sign that starts a formula in Excel is made harmless. */
function cell(value: string | number): string {
  const text = String(value);
  return `"${(/^([=@\t]|[+-](?!\d))/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

/** The first sign lets Excel show Urdu. */
export const toCsv = (rows: (string | number)[][]): string => `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

/** Only in the browser. */
export function downloadCsv(name: string, rows: (string | number)[][]): void {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
