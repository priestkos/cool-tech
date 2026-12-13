
import { Accordion, AccordionItem } from "@/components/fabricui/accordion";
import "./accordion-demo.css";

const FAQ = [
  {
    q: "How does billing work?",
    a: [
      "Billing with Egoist is simple and transparent. Choose a plan that fits your needs, add your payment method, and you're ready to go.",
      "Track your usage, view payment history, download invoices, and manage your subscription, all from one place.",
    ],
  },
  {
    q: "Can I cancel my plan anytime?",
    a: ["Yes. Cancel from your account settings in two clicks. You keep access until the end of your current billing period, and nothing renews after that."],
  },
  {
    q: "Do you offer refunds?",
    a: ["If something isn't right within the first 14 days, reach out and we'll refund you in full, no questions, no forms."],
  },
  {
    q: "Can I invite my team?",
    a: [
      "Every plan includes collaborators. Invite teammates by email and choose whether they can edit, comment, or only view.",
      "Seats are billed per month, prorated to the day.",
    ],
  },
  {
    q: "Is my data secure?",
    a: ["All data is encrypted in transit and at rest. We never sell your data, and you can export or delete everything whenever you like."],
  },
];

// the same FAQ as the original Accordion page
export default function AccordionDemo() {
  return (
    <div className="demo-accordion frame__slot">
      <Accordion id="faq">
        {FAQ.map(f => (
          <AccordionItem key={f.q} title={f.q}>
            {f.a.map(p => <p key={p}>{p}</p>)}
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
