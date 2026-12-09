
import { DatePicker } from "@/components/fabricui/date-picker";
import "./date-picker-demo.css";

// the same "Due date" field as the original Date picker page
export default function DatePickerDemo() {
  return (
    <div className="demo-date-picker dp">
      <span className="dp__label" id="dp-label">Due date</span>
      <div className="dp__slot">
        <DatePicker aria-labelledby="dp-label" placeholder="Pick a date" />
      </div>
    </div>
  );
}
