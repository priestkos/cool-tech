
import { Select } from "@/components/fabricui/select";
import "./select-demo.css";

// the same plan picker as the original Select page
const PLANS = [
  { value: "starter", label: "Starter", meta: "Free" },
  { value: "pro", label: "Pro", meta: "$12/mo" },
  { value: "team", label: "Team", meta: "$29/mo" },
  { value: "business", label: "Business", meta: "$79/mo" },
  { sep: true as const },
  { value: "enterprise", label: "Enterprise", meta: "Custom" },
];

export default function SelectDemo() {
  return (
    <div className="demo-select frame__slot">
      <Select options={PLANS} defaultValue="pro" label="Plan" />
    </div>
  );
}
