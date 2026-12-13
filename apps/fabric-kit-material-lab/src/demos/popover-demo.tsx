
import * as React from "react";
import { Popover } from "@/components/fabricui/popover";
import { Button } from "@/components/fabricui/button";
import { Switch, SwitchRow } from "@/components/fabricui/switch";
import "./popover-demo.css";

// Hugeicons, as on the original page
const FILE = ["M8 7L16 7", "M8 11L12 11", "M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z"];

// the same Share popover as the original Popover page
export default function PopoverDemo() {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const reset = () => { clearTimeout(timer.current); setCopied(false); };
  React.useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="demo-popover">
      <Popover
        trigger="Share"
        label="Share Q3 report"
        onHidden={reset}
        bar={<>
          <span className="file__icon" aria-hidden="true"><svg className="icon icon--sm" viewBox="0 0 24 24">{FILE.map(d => <path key={d} d={d} />)}</svg></span>
          <div className="file__text"><div className="file__name">Q3 report.pdf</div><div className="file__meta">Edited 2h ago</div></div>
        </>}
      >
        <h2 className="pop__title">Share “Q3 report”</h2>
        <p className="pop__desc">Anyone with the link can view.</p>
        <div className="link">
          <span className="link__url">acme.studio/f/q3-report</span>
          <Button
            variant="soft"
            size="sm"
            className="link__copy"
            onClick={() => {
              navigator.clipboard?.writeText("https://acme.studio/f/q3-report").catch(() => {});
              setCopied(true);
              clearTimeout(timer.current);
              timer.current = setTimeout(reset, 1600);
            }}
          >
            {copied ? <><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5" /></svg><span>Copied</span></> : <span>Copy</span>}
          </Button>
        </div>
        <div className="sep" />
        <div className="people">
          <div className="person"><span className="person__avatar" aria-hidden="true">MC</span><span className="person__name">Mira Chen <span>(you)</span></span><span className="person__role">Owner</span></div>
          <div className="person"><span className="person__avatar" aria-hidden="true">JP</span><span className="person__name">Jon Park</span><span className="person__role">Can edit</span></div>
        </div>
        <div className="sep" />
        <SwitchRow className="setting">
          <span className="setting__name" id="allow-comments">Allow comments</span>
          <Switch defaultChecked aria-labelledby="allow-comments" />
        </SwitchRow>
      </Popover>
    </div>
  );
}
