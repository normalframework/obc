// Parse Modelica CombiTimeTable CSV (# columns: …).
const fs = require("fs");

function parseCombi(file) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  let columns = null;
  const rows = [];
  for (const line of lines) {
    const col = line.match(/^# columns:\s*(.*)$/);
    if (col) {
      columns = col[1].trim().split(/\s+/);
      continue;
    }
    if (!line || line.startsWith("#") || line.startsWith("double ")) continue;
    const parts = line.trim().split(/\s+/).map(Number);
    if (parts.length >= 2 && parts.every((n) => Number.isFinite(n))) rows.push(parts);
  }
  if (!columns) throw new Error(`no column header in ${file}`);
  return { columns, rows };
}

module.exports = { parseCombi };