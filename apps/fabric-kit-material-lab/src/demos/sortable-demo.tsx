
import { SortableList } from "@/components/fabricui/sortable";

// the same launch checklist as the original Sortable list page
const TASKS = [
  { title: "Write the announcement", meta: "Mon" },
  { title: "Record the demo video", meta: "Tue" },
  { title: "Update the pricing page", meta: "Wed" },
  { title: "Prepare the press kit", meta: "Thu" },
  { title: "Schedule the social posts", meta: "Fri" },
  { title: "Brief the support team", meta: "Fri" },
];

export default function SortableDemo() {
  return <SortableList items={TASKS} />;
}
