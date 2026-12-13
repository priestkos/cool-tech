
import * as React from "react";
import { Button } from "@/components/fabricui/button";
import { FoldMap, type FoldMapHandle } from "@/components/fabricui/map";
import "./map-demo.css";

// the same map as the original Map page: San Francisco, folded, with the Fold button
export default function MapDemo() {
  const stage = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<FoldMapHandle>(null);
  return (
    <div className="demo-map">
      <div ref={stage} className="mp-stage">
        <FoldMap
          ref={map}
          onOpenChange={open => stage.current?.toggleAttribute("data-open", open)}
          onReady={() => stage.current?.setAttribute("data-ready", "")}
        />
        <p className="mp-hint">Click the map to unfold it</p>
        <Button variant="soft" size="sm" className="mp-fold" onClick={() => map.current?.close()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6.50232 13.2635C7.34673 13.2515 10.1432 12.6706 10.7361 13.2635C11.329 13.8564 10.7481 16.6529 10.7361 17.4973M13.2685 6.49733C13.2565 7.34173 12.6756 10.1382 13.2685 10.7311C13.8614 11.324 16.6579 10.7431 17.5023 10.7311M20.9991 2.99902L13.6103 10.3812M10.3691 13.6237L3 21.001" /></svg>
          Fold
        </Button>
      </div>
    </div>
  );
}
