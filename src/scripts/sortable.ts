// Click-to-sort for tables marked data-sortable: header cells with a <button> sort their column
// (numbers by data-v or the cell text, descending first). The active column carries aria-sort.
const valueOf = (cell: Element | undefined): number | string => {
  if (!cell) return "";
  const raw = (cell as HTMLElement).dataset.v ?? cell.textContent?.trim() ?? "";
  const n = Number(raw.replace(",", ".").replace(/[^\d.-]/g, ""));
  return raw !== "" && Number.isFinite(n) && /\d/.test(raw) ? n : raw.toLowerCase();
};

document.querySelectorAll<HTMLTableElement>("table[data-sortable]").forEach((table) => {
  const body = table.tBodies[0];
  if (!body) return;
  const headers = [...table.tHead?.rows[0]?.cells ?? []];
  headers.forEach((th, index) => {
    const button = th.querySelector("button");
    if (!button) return;
    button.addEventListener("click", () => {
      const descending = th.getAttribute("aria-sort") !== "descending";
      headers.forEach((h) => h.removeAttribute("aria-sort"));
      th.setAttribute("aria-sort", descending ? "descending" : "ascending");
      const rows = [...body.rows];
      rows.sort((a, b) => {
        const x = valueOf(a.cells[index]);
        const y = valueOf(b.cells[index]);
        const cmp = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "cs");
        return descending ? -cmp : cmp;
      });
      body.append(...rows);
    });
  });
});

// Rows with data-href open their link on click (the name inside stays a real link for keyboards).
document.querySelectorAll<HTMLTableRowElement>("tr[data-href]").forEach((row) => {
  row.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    location.href = row.dataset.href!;
  });
});
