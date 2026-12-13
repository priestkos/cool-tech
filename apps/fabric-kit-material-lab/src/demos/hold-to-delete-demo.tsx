
import * as React from "react";
import { HoldToDelete, HoldButton, type HoldToDeleteHandle } from "@/components/fabricui/hold-to-delete";
import { Slides } from "@/components/docs/slides";
import "./hold-to-delete-demo.css";

// the same files as the original Hold to delete page
export const FILES = [
  {
    name: "Q4 report.pdf",
    meta: "2.4 MB · Edited 2h ago",
    icon: <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13V10.6569C20 9.83935 20 9.4306 19.8478 9.06306C19.6955 8.69552 19.4065 8.40649 18.8284 7.82843L14.0919 3.09188C13.593 2.593 13.3436 2.34355 13.0345 2.19575C12.9702 2.165 12.9044 2.13772 12.8372 2.11401C12.5141 2 12.1614 2 11.4558 2C8.21082 2 6.58831 2 5.48933 2.88607C5.26731 3.06508 5.06508 3.26731 4.88607 3.48933C4 4.58831 4 6.21082 4 9.45584V13M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5" /><path d="M19.75 16H17.25C16.6977 16 16.25 16.4477 16.25 17V19M16.25 19V22M16.25 19H19.25M4.25 22V19.5M4.25 19.5V16H6C6.9665 16 7.75 16.7835 7.75 17.75C7.75 18.7165 6.9665 19.5 6 19.5H4.25ZM10.25 16H11.75C12.8546 16 13.75 16.8954 13.75 18V20C13.75 21.1046 12.8546 22 11.75 22H10.25V16Z" /></svg>,
  },
  {
    name: "Moodboard.png",
    meta: "6.1 MB · Edited yesterday",
    icon: <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="7.5" cy="7.5" r="1.5" /><path d="M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z" /><path d="M5 21C9.37246 15.775 14.2741 8.88406 21.4975 13.5424" /></svg>,
  },
  {
    name: "Brand assets.zip",
    meta: "48 MB · Edited Mon",
    icon: <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 22V9.45584C4 6.21082 4 4.58831 4.88607 3.48933C5.06508 3.26731 5.26731 3.06508 5.48933 2.88607C6.58831 2 8.21082 2 11.4558 2C12.1614 2 12.5141 2 12.8372 2.11401C12.9044 2.13772 12.9702 2.165 13.0345 2.19575C13.3436 2.34355 13.593 2.593 14.0919 3.09188L18.8284 7.82843C19.4065 8.40649 19.6955 8.69552 19.8478 9.06306C20 9.4306 20 9.83935 20 10.6569V14C20 17.7712 20 19.6569 18.8284 20.8284C17.8971 21.7598 16.5144 21.9508 14.0919 21.9899M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5" /><path d="M7.5 5.5H7M10 7.5H9.5M7.5 9.5H7M10 11.5226H9.5M7.5 13.5H7" /><path d="M11 22.0001V19C11 17.8954 10.1046 17 9 17C7.89543 17 7 17.8954 7 19V22.0001H11Z" /></svg>,
  },
  {
    name: "Meeting notes.txt",
    meta: "12 KB · Edited Nov 24",
    icon: <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7L16 7" /><path d="M8 11L12 11" /><path d="M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z" /></svg>,
  },
];

// the same two screens as the original Hold to delete page
export default function HoldToDeleteDemo() {
  const list = React.useRef<HoldToDeleteHandle>(null);
  const t = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(t.current), []);
  return (
    <Slides labels={["List", "Button"]}>
      <div className="demo-hold-to-delete hd-wrap">
        {/* a demo: once every file is gone, they come back after a moment */}
        <HoldToDelete ref={list} items={FILES} onEmpty={() => { t.current = setTimeout(() => list.current?.restore(), 1600); }} />
        <p className="hd-hint">Let go early to keep it</p>
      </div>
      <div className="demo-hold-to-delete hd-wrap">
        <HoldButton label="Hold to delete" doneLabel="Deleted" />
        <p className="hd-hint">Let go early to cancel</p>
      </div>
    </Slides>
  );
}
