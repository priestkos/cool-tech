
import { Checkbox } from "@/components/fabricui/checkbox";
import { Slides, Variant } from "@/components/docs/slides";
import "./checkbox-demo.css";

const TODOS = [
  { text: "Review the Q3 report", on: true },
  { text: "Reply to Jon", on: false },
  { text: "Book the studio for Friday", on: false },
  { text: "Ship the slider", on: false },
];

const TOPPINGS = [
  { text: "Avocado", on: true },
  { text: "Jalapeños", on: false },
  { text: "Habaneros", on: true },
  { text: "Mushrooms", on: false },
  { text: "Caramelised onions", on: false },
  { text: "Fried egg", on: false },
  { text: "Aged cheddar", on: true },
  { text: "Pepper jack", on: true },
  { text: "Chipotle aioli", on: false },
];

// the same two screens as the original Checkbox page
export default function CheckboxDemo() {
  return (
    <Slides labels={["List", "Pills"]}>
      <Variant label="List">
        <ul className="demo-checkbox todo">
          {TODOS.map(t => (
            <li key={t.text}><label className="todo__row"><Checkbox defaultChecked={t.on} /><span className="todo__text">{t.text}</span></label></li>
          ))}
        </ul>
      </Variant>
      <Variant label="Pills">
        <div className="demo-checkbox pills" role="group" aria-label="Toppings">
          {TOPPINGS.map(t => (
            <label className="pill" key={t.text}><Checkbox round defaultChecked={t.on} />{t.text}</label>
          ))}
        </div>
      </Variant>
    </Slides>
  );
}
