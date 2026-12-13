
import * as React from "react";
import { TooltipProvider, type TooltipProviderHandle } from "@/components/fabricui/tooltip";
import { Avatar, AvatarStack } from "@/components/fabricui/avatar";
import { Slides, Variant } from "@/components/docs/slides";
import "./tooltip-demo.css";

const FILL: React.CSSProperties = { position: "absolute", inset: 0 };

// Hugeicons, as on the original page
const Svg = ({ d }: { d: string[] }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{d.map(p => <path key={p} d={p} />)}</svg>
);
const BOLD = ["M5 6C5 4.58579 5 3.87868 5.43934 3.43934C5.87868 3 6.58579 3 8 3H12.5789C15.0206 3 17 5.01472 17 7.5C17 9.98528 15.0206 12 12.5789 12H5V6Z", "M12.4286 12H13.6667C16.0599 12 18 14.0147 18 16.5C18 18.9853 16.0599 21 13.6667 21H8C6.58579 21 5.87868 21 5.43934 20.5607C5 20.1213 5 19.4142 5 18V12"];
const ITALIC = ["M12 4H19", "M8 20L16 4", "M5 20H12"];
const UNDERLINE = ["M5.5 3V11.5C5.5 15.0899 8.41015 18 12 18C15.5899 18 18.5 15.0899 18.5 11.5V3", "M3 21H21"];
const LINK = ["M9.14339 10.691L9.35031 10.4841C11.329 8.50532 14.5372 8.50532 16.5159 10.4841C18.4947 12.4628 18.4947 15.671 16.5159 17.6497L13.6497 20.5159C11.671 22.4947 8.46279 22.4947 6.48405 20.5159C4.50532 18.5372 4.50532 15.329 6.48405 13.3503L6.9484 12.886", "M17.0516 11.114L17.5159 10.6497C19.4947 8.67095 19.4947 5.46279 17.5159 3.48405C15.5372 1.50532 12.329 1.50532 10.3503 3.48405L7.48405 6.35031C5.50532 8.32904 5.50532 11.5372 7.48405 13.5159C9.46279 15.4947 12.671 15.4947 14.6497 13.5159L14.8566 13.309"];
const COMMENT = ["M8 13.0012H16M8 8.00122H12", "M12 18.0012H15C18.2998 18.0012 19.9497 18.0012 20.9749 16.9761C22 15.951 22 14.3011 22 11.0012V9.50122C22 6.20139 22 4.55147 20.9749 3.52635C19.9497 2.50122 18.2998 2.50122 15 2.50122H9C5.70017 2.50122 4.05025 2.50122 3.02513 3.52635C2 4.55147 2 6.20139 2 9.50122V14.0012C2 14.4656 2 14.6978 2.02201 14.8931C2.20484 16.5158 3.48545 17.7964 5.10812 17.9792C5.30344 18.0012 5.53563 18.0012 6 18.0012V20.0819C6 20.9044 6 21.3157 6.26407 21.457C6.52814 21.5983 6.87033 21.3702 7.5547 20.914L12 18.0012Z"];
const COPY = ["M7.5 14.5C7.5 11.2002 7.5 9.55025 8.52513 8.52513C9.55025 7.5 11.2002 7.5 14.5 7.5C17.7998 7.5 19.4497 7.5 20.4749 8.52513C21.5 9.55025 21.5 11.2002 21.5 14.5C21.5 17.7998 21.5 19.4497 20.4749 20.4749C19.4497 21.5 17.7998 21.5 14.5 21.5C11.2002 21.5 9.55025 21.5 8.52513 20.4749C7.5 19.4497 7.5 17.7998 7.5 14.5Z", "M7.5 16.5C6.10355 16.5 5.40533 16.5 4.84402 16.3036C3.83866 15.9518 3.0482 15.1613 2.69641 14.156C2.5 13.5947 2.5 12.8964 2.5 11.5V9.5C2.5 6.20017 2.5 4.55025 3.52513 3.52513C4.55025 2.5 6.20017 2.5 9.5 2.5H11.5C12.8964 2.5 13.5947 2.5 14.156 2.69641C15.1613 3.0482 15.9518 3.83866 16.3036 4.84402C16.5 5.40533 16.5 6.10355 16.5 7.5"];

/** A toolbar button that stays pressed (Bold, Italic, Underline). */
function Toggle({ label, keys, d }: { label: string; keys: string; d: string[] }) {
  const [on, setOn] = React.useState(false);
  return (
    <button className="tool" type="button" aria-label={label} aria-pressed={on} data-tip={label} data-keys={keys} onClick={() => setOn(x => !x)}>
      <Svg d={d} />
    </button>
  );
}

// the same two screens as the original Tooltip page
export default function TooltipDemo() {
  const tips = React.useRef<TooltipProviderHandle>(null);
  return (
    <TooltipProvider ref={tips} className="fui demo-tooltip" style={FILL}>
      <Slides labels={["Toolbar", "People"]} onChange={() => tips.current?.hide(true)}>
        <Variant label="Toolbar">
          <div className="toolbar" role="toolbar" aria-label="Formatting">
            <Toggle label="Bold" keys="⌘ B" d={BOLD} />
            <Toggle label="Italic" keys="⌘ I" d={ITALIC} />
            <Toggle label="Underline" keys="⌘ U" d={UNDERLINE} />
            <span className="toolbar__sep" aria-hidden="true" />
            <button className="tool" type="button" aria-label="Add link" data-tip="Add link" data-keys="⌘ K"><Svg d={LINK} /></button>
            <button className="tool" type="button" aria-label="Comment" data-tip="Comment" data-keys="⌘ ⌥ M"><Svg d={COMMENT} /></button>
            <span className="toolbar__sep" aria-hidden="true" />
            <button className="tool" type="button" aria-label="Copy link" data-tip="Copy link" data-copy=""><Svg d={COPY} /></button>
          </div>
        </Variant>
        <Variant label="People">
          <AvatarStack aria-label="People here">
            {["Mira Chen", "Jon Park", "Ada Lee", "Sam Rivera"].map(n => <Avatar key={n} as="button" size="sm" name={n} weave data-tip={n} />)}
            <Avatar as="button" size="sm" className="avatar--more" aria-label="3 more people" data-tip="Noor, Theo and Kai" data-side="bottom">+3</Avatar>
          </AvatarStack>
        </Variant>
      </Slides>
    </TooltipProvider>
  );
}
