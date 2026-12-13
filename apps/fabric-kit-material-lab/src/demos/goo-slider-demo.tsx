
import * as React from "react";
import { GooSlider } from "@/components/fabricui/goo-slider";
import { GooRange } from "@/components/fabricui/goo-range";
import { GooSteps } from "@/components/fabricui/goo-steps";
import { GooLiquid } from "@/components/fabricui/goo-liquid";
import { Slides } from "@/components/docs/slides";
import "./goo-slider-demo.css";

const money = (v: number) => "$" + v.toLocaleString("en-US");
const showRange = ([a, b]: [number, number]) => (a === b ? money(a) : `${money(a)} – ${money(b)}`);
const QUALITIES = ["240p", "480p", "720p", "1080p", "4K"];

// the same four screens as the original Slider page (slider.html)
export default function GooSliderDemo() {
  const [range, setRange] = React.useState<[number, number]>([180, 640]);
  const [quality, setQuality] = React.useState(QUALITIES[3]);
  return (
    <Slides labels={["Value", "Range", "Steps", "Liquid"]}>
      {/* (data-no-swipe: dragging the slider never swipes the slides, as on the original's .gs) */}
      <div className="demo-goo-slider slider-demo" data-no-swipe="">
        <GooSlider defaultValue={64} />
      </div>
      <div className="demo-goo-slider slider-demo">
        <p className="gx-readout">Price <b>{showRange(range)}</b></p>
        <GooRange min={0} max={1000} step={10} defaultValue={[180, 640]} format={money} onValueChange={setRange} labels={["Minimum price", "Maximum price"]} />
      </div>
      <div className="demo-goo-slider slider-demo">
        <p className="gx-readout">Quality <b>{quality}</b></p>
        <GooSteps steps={QUALITIES} defaultValue={3} onValueChange={(_i, s) => setQuality(s)} label="Quality" />
      </div>
      <div className="demo-goo-slider slider-demo">
        <GooLiquid defaultValue={62} label="Volume" />
      </div>
    </Slides>
  );
}
