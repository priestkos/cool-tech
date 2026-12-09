
import { Switch, SwitchRow } from "@/components/fabricui/switch";
import "./switch-demo.css";

const ROWS = [
  { id: "sw-sound", name: "Sound effects", hint: "Little clicks when things happen", on: true },
  { id: "sw-previews", name: "Show previews", hint: "Peek at files when you hover them", on: false },
  { id: "sw-digest", name: "Weekly digest", hint: "One email on Mondays", on: true },
  { id: "sw-beta", name: "Beta features", hint: "Not available on your plan", on: false, disabled: true },
];

// the same Preferences card as the original Switch page
export default function SwitchDemo() {
  return (
    <div className="demo-switch card">
      <div className="card__title">Preferences</div>
      {ROWS.map(r => (
        <SwitchRow key={r.id} className="row" data-disabled={r.disabled ? "" : undefined}>
          <div className="row__text"><div className="row__name" id={r.id}>{r.name}</div><div className="row__hint">{r.hint}</div></div>
          <Switch defaultChecked={r.on} aria-labelledby={r.id} disabled={r.disabled} />
        </SwitchRow>
      ))}
    </div>
  );
}
