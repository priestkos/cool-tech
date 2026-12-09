import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "data-table",
  title: "Data table",
  group: "Display",
  description: "Sort, search, select and page through records.",
  files: ["components/fabricui/data-table.tsx", "components/fabricui/data-table.css", "lib/fabricui/data-table-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/goo-slide.js", "lib/fabricui/skeleton-engine.js", "lib/fabricui/avatar-engine.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["button", "checkbox", "skeleton", "badge", "avatar"],
  usage: `"use client";

import { DataTable, type DataTableColumn } from "@/components/fabricui/data-table";

type Invoice = { id: number; customer: string; cents: number };
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const money = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const columns: DataTableColumn<Invoice>[] = [
  { key: "id", label: "Invoice", width: "24%", sort: r => r.id, html: r => \`INV-\${r.id}\` },
  { key: "customer", label: "Customer", sort: r => r.customer, html: r => esc(r.customer) },
  { key: "amount", label: "Amount", align: "end", sort: r => r.cents, html: r => money(r.cents) },
];

export function Invoices({ rows }: { rows: Invoice[] }) {
  return <DataTable rows={rows} columns={columns} pageSize={6} loadMs={380} toolbar={<h2 className="dt__title">Invoices</h2>} />;
}`,
  props: [
    { name: "rows", type: "R[]", description: "Your records. New rows draw again, keeping the selection of rows still there." },
    { name: "columns", type: "{ key, label?, width?, align?, sort?, html, skeleton? }[]", description: "html(row) is the cell as HTML (escape what users typed). sort(row) makes the header sort: ascending, descending, none. skeleton is the cell's placeholder while loading: \"person\", \"badge\" or \"none\". A new columns array takes effect on the next draw (cells, sorting, skeletons); the header (which columns, labels, widths) is set when the table mounts." },
    { name: "rowId", type: "(row) => id", default: "row => row.id", description: "Each row's id. A new one takes effect on the next draw." },
    { name: "pageSize", type: "number", default: "8", description: "Rows per page. A change draws again right away." },
    { name: "selectable", type: "boolean", default: "false", description: "A checkbox column with select-all for the page; clicking a row ticks it. Read once, when the table mounts." },
    { name: "search", type: "(row, query) => boolean", description: "Does a row match? Used by ref.search(query). A new one takes effect on the next draw." },
    { name: "loadMs", type: "number", default: "0", description: "A short load on page and sort changes: skeletons with the dither glint. Read once, when the table mounts." },
    { name: "empty", type: "(query) => { icon?, title, sub?, action? }", description: "What shows when nothing matches, as HTML. A new one takes effect on the next draw." },
    { name: "summary", type: "(view, from, to) => string", description: "The footer's left side, as HTML (\"1–6 of 24\" by default). A new one takes effect on the next draw." },
    { name: "onSelect", type: "(ids) => void", description: "Called with the selected rows' ids." },
    { name: "toolbar", type: "ReactNode", description: "The bar above the table: a title (className=\"dt__title\"), a search, buttons." },
    { name: "children", type: "ReactNode", description: "Goes after the table: a bar of actions for selected rows (className=\"dt-bulk\"), say." },
    { name: "ref", type: "{ search(q), select(ids), load(ms), render(), selected }", description: "Search, select, show a load or draw again from code." },
  ],
};

export default entry;
