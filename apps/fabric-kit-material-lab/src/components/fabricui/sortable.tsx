
import * as React from "react";
import { mount } from "@/lib/fabricui/mount";
import { ClothSort } from "@/lib/fabricui/sortable-engine";
import "./sortable.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type SortableItem = {
  /** The row's text (also used in its grip's label). */
  title: string;
  /** The dim note at the row's end. */
  meta?: React.ReactNode;
};

export type SortableListProps = {
  /** The rows, in their starting order. Read when the list mounts; from then on it keeps its own order. */
  items: SortableItem[];
  /** Called with the items in their new order after a row is moved. */
  onOrderChange?: (items: SortableItem[]) => void;
  className?: string;
};

const GRIP = (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6H8.00635M8 12H8.00635M8 18H8.00635M15.9937 6H16M15.9937 12H16M15.9937 18H16" /></svg>
);

/**
 * Sortable list. Press a row and it lifts off the list as a piece of fabric,
 * pinched where you hold it; drag it and it follows your hand, the far end
 * trailing and swinging, rucking up when you change direction. The other rows
 * slide aside. Let go and it lands, flattens out and hands back to the real
 * row. Keyboard: each row's grip is a button; ↑ / ↓ move the row.
 */
export function SortableList({ items, onOrderChange, className }: SortableListProps) {
  const list = React.useRef<HTMLOListElement>(null);
  // the rows as they were when the list mounted: from here on the engine orders them
  const [rows] = React.useState(items);
  const onChange = React.useRef(onOrderChange);
  useIsoLayoutEffect(() => { onChange.current = onOrderChange; });

  useIsoLayoutEffect(() => {
    const el = list.current!;
    const index = new Map([...el.children].map((r, i) => [r, i]));
    const m = mount(() => new ClothSort(el, {
      onChange: order => onChange.current?.(order.map(r => rows[index.get(r)!])),
    }));
    return () => m.dispose();
    // the engine is made once, for the rows it was given
  }, []);

  return (
    <div className={["fui fui-sortable so-wrap", className].filter(Boolean).join(" ")}>
      <ol ref={list} className="fui fui-sortable so-list">
        {rows.map((r, i) => (
          <li key={i} className="so-row"><button className="so-grip" type="button" aria-label={`Move: ${r.title}. Use the arrow keys`}>{GRIP}</button><span className="so-title">{r.title}</span><span className="so-meta">{r.meta}</span></li>
        ))}
      </ol>
    </div>
  );
}
