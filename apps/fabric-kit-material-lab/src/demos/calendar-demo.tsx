
import * as React from "react";
import { Calendar } from "@/components/fabricui/calendar";
import "./calendar-demo.css";

// the same range as the original Calendar page: today and the four days after
export default function CalendarDemo() {
  const [range] = React.useState(() => {
    const today = new Date();
    return { start: today, end: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 4) };
  });
  return (
    <div className="demo-calendar frame__slot">
      <Calendar defaultValue={range} />
    </div>
  );
}
