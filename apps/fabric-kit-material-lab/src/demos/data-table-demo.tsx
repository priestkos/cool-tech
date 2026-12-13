
import * as React from "react";
import { DataTable, type DataTableHandle, type DataTableColumn } from "@/components/fabricui/data-table";
import { InputGroup, InputGroupInput } from "@/components/fabricui/input";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { ContextMenu } from "@/lib/fabricui/context-menu-engine";
import { ClothDrop } from "@/lib/fabricui/cloth-drop";
import { mount } from "@/lib/fabricui/mount";
import { Slides, Variant } from "@/components/docs/slides";
import "@/components/fabricui/context-menu.css";
import "./data-table-demo.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

const I: Record<string, string> = {"search": "<path d=\"M17 17L21 21\" /><path d=\"M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z\" />", "more": "<path d=\"M6.00449 12.5V12M18.0045 12.5V12M12.0045 12.5V12M7.00449 12.5C7.00449 11.9477 6.55677 11.5 6.00449 11.5C5.4522 11.5 5.00449 11.9477 5.00449 12.5C5.00449 13.0523 5.4522 13.5 6.00449 13.5C6.55677 13.5 7.00449 13.0523 7.00449 12.5ZM19.0045 12.5C19.0045 11.9477 18.5568 11.5 18.0045 11.5C17.4522 11.5 17.0045 11.9477 17.0045 12.5C17.0045 13.0523 17.4522 13.5 18.0045 13.5C18.5568 13.5 19.0045 13.0523 19.0045 12.5ZM13.0045 12.5C13.0045 11.9477 12.5568 11.5 12.0045 11.5C11.4522 11.5 11.0045 11.9477 11.0045 12.5C11.0045 13.0523 11.4522 13.5 12.0045 13.5C12.5568 13.5 13.0045 13.0523 13.0045 12.5Z\" />", "userAdd": "<path d=\"M3 20.5002C3.28417 16.8058 6.3 13.7193 10.0008 13.5379C10.3134 13.5226 10.6446 13.5097 11 13.5L11.995 13.5663C12.6939 13.6129 13.3665 13.7543 14 13.9777\" /><path d=\"M18 15.5V21.5M21 18.5L15 18.5\" /><circle cx=\"11\" cy=\"6.5\" r=\"4\" />", "trash": "<path d=\"M18.8516 16.3743L19.5 6H4.5L5.14839 16.3743C5.315 19.0401 5.39831 20.373 6.26426 21.1865C7.13021 22 8.46571 22 11.1367 22H12.8633C15.5343 22 16.8698 22 17.7357 21.1865C18.6017 20.373 18.685 19.0401 18.8516 16.3743Z\" /><path d=\"M16 6H21M16 6L15.3778 4.34082C15.0007 3.33524 14.8122 2.83245 14.4402 2.50292C14.3213 2.39765 14.1904 2.3069 14.0501 2.2326C13.6109 2 13.074 2 12 2C10.926 2 10.3891 2 9.9499 2.2326C9.8096 2.3069 9.67865 2.39765 9.55982 2.50292C9.18783 2.83245 8.99928 3.33524 8.62219 4.34082L8 6M16 6H8M3 6H8\" /><path d=\"M9.5 11V17M14.5 11V17\" />", "mail": "<path d=\"M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6\" /><path d=\"M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z\" />", "download": "<path d=\"M16.9504 12.1817C17.1981 12.814 16.5076 13.5726 15.1267 15.0899C13.6702 16.6902 12.9201 17.4904 12 17.5C11.0799 17.4904 10.3298 16.6902 8.87331 15.0899C7.49239 13.5726 6.80193 12.814 7.04964 12.1817C7.05868 12.1586 7.06851 12.1359 7.0791 12.1135C7.34928 11.542 8.24477 11.5029 10 11.5002V4.99998C10 4.53501 10 4.30253 10.0511 4.11179C10.1898 3.59414 10.5941 3.1898 11.1118 3.05111C11.3025 3 11.535 3 12 3C12.4649 3 12.6974 3 12.8882 3.05111C13.4058 3.1898 13.8102 3.59414 13.9489 4.11179C14 4.30253 14 4.53501 14 4.99998V11.5002C15.7552 11.5029 16.6507 11.542 16.9209 12.1135C16.9315 12.1359 16.9413 12.1586 16.9504 12.1817Z\" /><path d=\"M5.00006 21H19.0001\" />", "edit": "<circle cx=\"11\" cy=\"6.5\" r=\"4\" /><path d=\"M20.6887 15.4339L20.0661 14.8113C19.651 14.3962 18.978 14.3962 18.5629 14.8113L15.2141 18.1601C14.769 18.6052 14.4656 19.1722 14.3421 19.7895L14 21.5L15.7105 21.1579C16.3278 21.0344 16.8948 20.731 17.3399 20.2859L20.6887 16.9371C21.1038 16.522 21.1038 15.849 20.6887 15.4339Z\" /><path d=\"M3 20.5002C3.28417 16.8058 6.3 13.7193 10.0008 13.5379C10.3134 13.5226 10.6446 13.5097 11 13.5L11.995 13.5663C12.6939 13.6129 13.3665 13.7543 14 13.9777\" />", "x": "<path d=\"M18.9991 19L5 5.00098\" /><path d=\"M19 5L5.00092 18.999\" />", "searchX": "<path d=\"M17 17L21 21\" /><path d=\"M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z\" /><path d=\"M8 8L11 11M11 11L14 14M11 11L14 8M11 11L8 14\" />", "invoice": "<path d=\"M4 18.6458V8.05426C4 5.20025 4 3.77325 4.87868 2.88663C5.75736 2 7.17157 2 10 2H14C16.8284 2 18.2426 2 19.1213 2.88663C20 3.77325 20 5.20025 20 8.05426V18.6458C20 20.1575 20 20.9133 19.538 21.2108C18.7831 21.6971 17.6161 20.6774 17.0291 20.3073C16.5441 20.0014 16.3017 19.8485 16.0325 19.8397C15.7417 19.8301 15.4949 19.9768 14.9709 20.3073L13.06 21.5124C12.5445 21.8374 12.2868 22 12 22C11.7132 22 11.4555 21.8374 10.94 21.5124L9.02913 20.3073C8.54415 20.0014 8.30166 19.8485 8.03253 19.8397C7.74172 19.8301 7.49493 19.9768 6.97087 20.3073C6.38395 20.6774 5.21687 21.6971 4.46195 21.2108C4 20.9133 4 20.1575 4 18.6458Z\" /><path d=\"M11 11H8\" /><path d=\"M14 7L8 7\" />", "users": "<path d=\"M16 21C15.7668 18.0685 13.3422 15.7477 10.3085 15.5521L9.49999 15.5C9.21121 15.5076 8.94209 15.5178 8.68816 15.5298C5.68124 15.6723 3.23089 18.0974 3 21\" /><path d=\"M12.75 9.75C12.75 11.5449 11.2949 13 9.5 13C7.70508 13 6.25 11.5449 6.25 9.75C6.25 7.95507 7.70508 6.5 9.5 6.5C11.2949 6.5 12.75 7.95507 12.75 9.75Z\" /><path d=\"M21 17.501C20.7709 14.6314 18.4541 12.2748 15.5 11.9961\" /><path d=\"M15.9877 9C16.8965 8.42434 17.5001 7.40788 17.5001 6.25C17.5001 4.45507 16.0496 3 14.2602 3C13.3811 3 12.5838 3.35121 12.0001 3.92139\" />", "tick": "<path d=\"M5 14L8.5 17.5L19 6.5\" />", "more2": "<path d=\"M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18\" />"};
const svg = (k: string) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const Svg = ({ k }: { k: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[k] }} />;
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/* ================================================================ Members */
type Member = { id: number; name: string; email: string; role: string; status: string; mins: number };
const NAMES = ["Mira Chen", "Jon Park", "Ada Lee", "Sam Rivera", "Noah Kim", "Lena Ortiz", "Theo Grant", "Iris Novak",
  "Omar Haddad", "Priya Shah", "Felix Wong", "Zoe Martin", "Ravi Patel", "Elena Rossi", "Kai Nakamura", "Maya Brooks",
  "Leo Fischer", "Nina Petrova", "Hugo Laurent", "Aria Singh", "Ben Carter", "Yuki Tanaka", "Sofia Alves", "Dan Moore"];
const ROLES = ["Owner", "Admin", "Editor", "Viewer"];
const ROLE_OF = (i: number) => i === 0 ? "Owner" : ["Admin", "Editor", "Editor", "Viewer", "Editor", "Admin", "Viewer", "Editor"][i % 8];
const STATUS_OF = (i: number) => [5, 13, 19].includes(i) ? "Invited" : [10].includes(i) ? "Suspended" : "Active";
const AGO = [0, 4, 12, 35, 58, 90, 140, 260, 380, 600, 1300, 1500, 2900, 4300, 7200, 9000, 11000, 15000, 20000, 26000, 30000, 41000, 52000, 60000];
const MEMBERS = (): Member[] => NAMES.map((name, i) => ({
  id: i + 1, name,
  email: name.toLowerCase().replace(" ", ".") + "@acme.studio",
  role: ROLE_OF(i), status: STATUS_OF(i),
  mins: STATUS_OF(i) === "Invited" ? Infinity : AGO[(i * 7) % AGO.length],
}));
const ago = (m: number) => m === Infinity ? "—" : m < 2 ? "Just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
const STATUS: Record<string, string> = {
  Active: "badge badge--sm badge--success badge--dot",
  Invited: "badge badge--sm badge--dot badge--busy",
  Suspended: "badge badge--sm badge--danger badge--dot",
};
const MEMBER_COLUMNS: DataTableColumn<Member>[] = [
  { key: "name", label: "Name", width: "36%", skeleton: "person", sort: r => r.name,
    html: r => `<div class="dt__person"><span class="avatar avatar--sm" data-name="${esc(r.name)}" data-weave aria-hidden="true">${esc(r.name.split(" ").map(w => w[0]).join(""))}</span>` +
      `<div class="dt__who"><span class="dt__name">${esc(r.name)}</span><span class="dt__sub">${esc(r.email)}</span></div></div>` },
  { key: "role", label: "Role", width: "15%", sort: r => ROLES.indexOf(r.role), html: r => esc(r.role) },
  { key: "status", label: "Status", width: "17%", skeleton: "badge", sort: r => ["Active", "Invited", "Suspended"].indexOf(r.status),
    html: r => `<span class="${STATUS[r.status]}">${r.status}</span>` },
  { key: "seen", label: "Last active", width: "16%", sort: r => r.mins === Infinity ? 1e12 : r.mins, html: r => ago(r.mins) },
  { key: "more", width: "52px", align: "end",
    html: r => `<button class="fui-btn fui-btn--sm dt__more" type="button" aria-label="Actions for ${esc(r.name)}" data-more>${svg("more")}</button>` },
];

function Members({ table }: { table: React.RefObject<DataTableHandle | null> }) {
  const [members, setMembers] = React.useState(MEMBERS);
  const list = React.useRef(members);
  useIsoLayoutEffect(() => { list.current = members; });
  const screen = React.useRef<HTMLDivElement>(null);
  const searchEl = React.useRef<HTMLInputElement>(null);
  const bulk = React.useRef<HTMLDivElement>(null);
  const bulkShow = React.useRef<(n: number) => void>(() => {});

  // the bar for selected rows (pops in as cloth), and the two menus
  useIsoLayoutEffect(() => {
    const b = bulk.current!, bulkBody = b.querySelector<HTMLElement>(".dt-bulk__body")!;
    const countEl = b.querySelector<HTMLElement>("[data-selected]")!;
    const ac = new AbortController(), signal = ac.signal;
    const m = mount(() => {
      const bulkVeil = new ClothDrop({ root: b, body: bulkBody, inner: bulkBody, stage: b.querySelector(".cloth"), canvas: b.querySelector("canvas"), tuck: 0, onHidden: undefined });
      (bulkVeil as ClothDrop & { popAmount: number }).popAmount = 0.7;   // a small bar: just a hint of the fabric settling

      /* role menu for the selection (drops from its button) */
      const roleMenu = new ContextMenu({
        label: "Change role",
        items: ["Admin", "Editor", "Viewer"].map(r => ({ id: r, text: r, icon: I.edit })),
        onSelect: (it: { id: string }) => {
          const sel = table.current!.selected;
          setMembers(l => l.map(x => (sel.has(x.id) && x.role !== "Owner" ? { ...x, role: it.id } : x)));
        },
      });

      /* a menu on every row: the ⋯ button, or right-click the row */
      const rowMenu: ContextMenu = new ContextMenu({
        label: "Member",
        items: [
          { id: "profile", text: "View profile", icon: I.users },
          { id: "role", text: "Change role", icon: I.edit, items: ["Admin", "Editor", "Viewer"].map(r => ({ id: "role:" + r, text: r, checked: false })) },
          { id: "resend", text: "Resend invite", icon: I.mail },
          { sep: true },
          { id: "remove", text: "Remove from team", icon: I.trash, danger: true },
        ],
        onOpen: (tr: HTMLElement) => {
          const mm = list.current.find(x => String(x.id) === tr.dataset.id)!;
          rowMenu.items[1].items.forEach((it: { text: string; checked: boolean; disabled: boolean }) => { it.checked = it.text === mm.role; it.disabled = mm.role === "Owner"; });
          rowMenu.set("role", { disabled: mm.role === "Owner" });
          rowMenu.set("resend", { disabled: mm.status !== "Invited" });
          rowMenu.set("remove", { disabled: mm.role === "Owner" });
        },
        onSelect: (it: { id: string }, tr: HTMLElement) => {
          const mm = list.current.find(x => String(x.id) === tr.dataset.id);
          if (!mm) return;
          if (it.id.startsWith("role:")) setMembers(l => l.map(x => (x === mm ? { ...x, role: it.id.slice(5) } : x)));
          else if (it.id === "remove") setMembers(l => l.filter(x => x !== mm));
          else if (it.id === "resend") setMembers(l => l.map(x => (x === mm ? { ...x, mins: Infinity } : x)));
        },
      });
      const tbody = screen.current!.querySelector("tbody")!;
      rowMenu.bind(tbody, "tr[data-id]");
      return { bulkVeil, roleMenu, rowMenu, tbody };
    });
    const { bulkVeil, roleMenu, rowMenu, tbody } = m.instance;

    tbody.addEventListener("click", (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-more]");
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      rowMenu.openAt(r.right - 236, r.bottom + 6, btn.closest("tr"), { keyboard: e.detail === 0 });
    }, { signal });
    b.querySelector("[data-bulk-role]")!.addEventListener("click", e => {
      const btn = e.currentTarget as HTMLElement, r = btn.getBoundingClientRect();
      roleMenu.openAt(r.left, r.bottom + 6, btn, { keyboard: (e as MouseEvent).detail === 0 });
    }, { signal });

    let bulkOn = false, restT: ReturnType<typeof setTimeout> | undefined;
    // the cloth's picture of the bar is made ahead of time, for the usual first
    // state ("1 selected"), so it pops the moment a row is ticked
    const ready = () => { countEl.textContent = "1 selected"; bulkVeil.prerender(); };
    ready();
    bulkShow.current = n => {
      clearTimeout(restT);
      if (n) countEl.textContent = `${n} selected`;
      if (n && !bulkOn) { bulkOn = true; bulkVeil.pop(); }
      else if (!n && bulkOn) { bulkOn = false; bulkVeil.unpop(); restT = setTimeout(ready, 220); }
    };
    return () => { ac.abort(); clearTimeout(restT); roleMenu.destroy(); rowMenu.destroy(); m.dispose(); };
  }, [table]);

  return (
    <div ref={screen} className="fui demo-data-table tbl-screen" onClick={e => {
      if ((e.target as HTMLElement).closest("[data-clear-search]")) { searchEl.current!.value = ""; table.current?.search(""); searchEl.current!.focus(); }
    }}>
      <DataTable
        ref={table}
        className="tbl-members"
        rows={members}
        pageSize={6}
        selectable
        loadMs={420}
        columns={MEMBER_COLUMNS}
        search={(r, q) => (r.name + " " + r.email).toLowerCase().includes(q.toLowerCase())}
        empty={q => ({
          icon: svg("searchX"),
          title: q ? `No members match “${esc(q)}”` : "No members yet",
          sub: q ? "Check the spelling, or search by email." : "Invite someone to get started.",
          action: q ? `<button class="fui-btn fui-btn--ghost fui-btn--sm" type="button" data-clear-search>Clear search</button>` : "",
        })}
        onSelect={ids => bulkShow.current(ids.length)}
        toolbar={<>
          <h2 className="dt__title">Members <Badge size="sm" className="tbl-count">{members.length}</Badge></h2>
          <InputGroup><Svg k="search" /><InputGroupInput ref={searchEl} type="search" placeholder="Search name or email" aria-label="Search members" autoComplete="off" onInput={e => table.current?.search(e.currentTarget.value)} /></InputGroup>
          <Button variant="primary"><Svg k="userAdd" />Invite</Button>
        </>}
      >
        <div ref={bulk} className="dt-bulk" role="region" aria-label="Selected members">
          <div className="cloth" aria-hidden="true"><canvas /></div>
          <div className="dt-bulk__body">
            <span className="dt-bulk__count" data-selected aria-live="polite" dangerouslySetInnerHTML={{ __html: "0 selected" }} />
            <Button variant="soft" size="sm" data-bulk-role><Svg k="edit" />Change role</Button>
            <Button variant="soft" size="sm" onClick={e => {
              const t = e.currentTarget.lastChild!, label = t.textContent;
              t.textContent = "Exported";
              setTimeout(() => { t.textContent = label; }, 1400);
            }}><Svg k="download" />Export</Button>
            <Button variant="danger" size="sm" onClick={() => {
              const gone = table.current!.selected;
              table.current!.select([]);
              setMembers(l => l.filter(x => !gone.has(x.id) || x.role === "Owner"));
            }}><Svg k="trash" />Remove</Button>
            <button className="fui-btn fui-btn--sm dt-bulk__close" type="button" aria-label="Clear selection" onClick={() => table.current!.select([])}><Svg k="x" /></button>
          </div>
        </div>
      </DataTable>
    </div>
  );
}

/* ================================================================ Invoices */
type Invoice = { id: number; customer: string; cents: number; date: Date; status: string };
const CUSTOMERS = ["Acme Studio", "Northwind", "Globex", "Initech", "Umbrella Co", "Hooli", "Stark & Co", "Wayne Labs", "Soylent", "Vandelay"];
const INVOICES: Invoice[] = Array.from({ length: 18 }, (_, i) => {
  const cents = [124000, 86050, 249900, 42000, 158025, 9900, 312500, 67480, 189900, 54320, 220000, 38750, 99000, 145060, 27500, 401200, 76400, 133300][i];
  const day = 28 - i * 1.5 | 0;
  return {
    id: 2041 - i, customer: CUSTOMERS[i % CUSTOMERS.length], cents,
    date: new Date(2026, 10, Math.max(1, day)), status: i < 4 ? "Open" : [6, 11, 15].includes(i) ? "Overdue" : "Paid",
  };
});
const money = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const INV: Record<string, string> = { Paid: "badge badge--sm badge--success badge--dot", Open: "badge badge--sm badge--dot", Overdue: "badge badge--sm badge--danger badge--dot" };
const INVOICE_COLUMNS: DataTableColumn<Invoice>[] = [
  { key: "id", label: "Invoice", width: "20%", sort: r => r.id, html: r => `<span class="dt__strong">INV-${r.id}</span>` },
  { key: "customer", label: "Customer", width: "26%", sort: r => r.customer, html: r => esc(r.customer) },
  { key: "date", label: "Issued", width: "17%", sort: r => +r.date, html: r => r.date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) },
  { key: "status", label: "Status", width: "17%", skeleton: "badge", sort: r => ["Overdue", "Open", "Paid"].indexOf(r.status), html: r => `<span class="${INV[r.status]}">${r.status}</span>` },
  { key: "amount", label: "Amount", align: "end", sort: r => r.cents, html: r => `<span class="dt__strong">${money(r.cents)}</span>` },
];

function Invoices({ table }: { table: React.RefObject<DataTableHandle | null> }) {
  return (
    <div className="fui demo-data-table tbl-screen">
      <DataTable
        ref={table}
        className="tbl-invoices"
        rows={INVOICES}
        pageSize={6}
        loadMs={380}
        columns={INVOICE_COLUMNS}
        summary={(view, from, to) => `Total <b>${money(view.reduce((s, r) => s + r.cents, 0))}</b> · ${from}–${to} of ${view.length}`}
        toolbar={<>
          <h2 className="dt__title">Invoices</h2>
          <Button variant="ghost"><Svg k="download" />Export CSV</Button>
        </>}
      />
    </div>
  );
}

// the same two screens as the original Data table page
export default function DataTableDemo() {
  const people = React.useRef<DataTableHandle>(null);
  const bills = React.useRef<DataTableHandle>(null);
  const loaded = React.useRef(new Set([0]));
  /* each screen loads when you arrive on it the first time (dither skeletons) */
  React.useEffect(() => { people.current?.load(700); }, []);
  return (
    <div className="contents">
    <div className="demo-data-table-room" aria-hidden="true" />
    <Slides labels={["Members", "Invoices"]} onChange={i => {
      (ContextMenu.open as ContextMenu | null)?.close({ instant: true, focus: false });
      if (!loaded.current.has(i)) { loaded.current.add(i); (i === 1 ? bills : people).current?.load(800); }
    }}>
      <Variant label="Members"><Members table={people} /></Variant>
      <Variant label="Invoices"><Invoices table={bills} /></Variant>
    </Slides>
    </div>
  );
}
