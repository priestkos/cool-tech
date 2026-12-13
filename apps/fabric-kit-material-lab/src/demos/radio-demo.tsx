
import { RadioGroup } from "@/components/fabricui/radio";
import { Slides, Variant } from "@/components/docs/slides";
import "./radio-demo.css";

// the same three screens as the original Radio group page
export default function RadioDemo() {
  return (
    <Slides labels={["List", "Cards", "Disabled"]}>
      <Variant label="List">
        <div className="demo-radio rg-screen">
          <div className="field-label" id="ship-l">Shipping</div>
          <RadioGroup aria-labelledby="ship-l" name="ship" defaultValue="standard" options={[
            { value: "standard", label: "Standard", meta: "Free" },
            { value: "express", label: "Express", meta: "$8" },
            { value: "overnight", label: "Overnight", meta: "$19" },
          ]} />
        </div>
      </Variant>
      <Variant label="Cards">
        <div className="demo-radio rg-screen">
          <div className="field-label" id="plan-l">Plan</div>
          <RadioGroup variant="cards" aria-labelledby="plan-l" name="plan" defaultValue="pro" options={[
            { value: "starter", label: "Starter", hint: "For trying things out", meta: "$0" },
            { value: "pro", label: "Pro", hint: "For one person shipping often", meta: "$12" },
            { value: "team", label: "Team", hint: "Shared workspace, up to 10", meta: "$29" },
          ]} />
        </div>
      </Variant>
      <Variant label="Disabled">
        <div className="demo-radio rg-screen">
          <div className="field-label" id="del-l">Delivery</div>
          <RadioGroup aria-labelledby="del-l" name="del" defaultValue="pickup" options={[
            { value: "pickup", label: "Pick up", meta: "Free" },
            { value: "courier", label: "Courier", meta: "$6" },
            { value: "same", label: "Same day", meta: "$24", disabled: true },
          ]} />
        </div>
      </Variant>
    </Slides>
  );
}
