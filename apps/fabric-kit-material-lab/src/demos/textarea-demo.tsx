
import * as React from "react";
import { Field, FieldLabel, FieldHint } from "@/components/fabricui/input";
import { Textarea, FieldFoot, FieldCount } from "@/components/fabricui/textarea";
import { Button } from "@/components/fabricui/button";
import { Slides, Variant } from "@/components/docs/slides";
import { ClothDrop } from "@/lib/fabricui/cloth-drop";
import { mount } from "@/lib/fabricui/mount";
import "./textarea-demo.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/**
 * Feedback: needs at least 10 characters. Too short: red, says why, and
 * shakes like cloth. Long enough: thanks. Typing clears the error (and hands
 * straight back to the live field if it's still moving).
 */
function Feedback() {
  const root = React.useRef<HTMLDivElement>(null);
  useIsoLayoutEffect(() => {
    const m = mount(() => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      const fb = q(".fb"), fbText = q<HTMLTextAreaElement>("#fb-text"), fbMsg = q("#fb-msg");
      const shaker = q(".shake");
      const veil = new ClothDrop({
        root: shaker,
        body: shaker.querySelector(".shake__body"),
        inner: shaker.querySelector(".shake__body"),
        stage: shaker.querySelector(".shake__cloth"),
        canvas: shaker.querySelector(".shake__cloth canvas"),
        onHidden: undefined,
        tuck: 0,
      });
      fbText.addEventListener("focus", () => fbText.setAttribute("data-focus", ""));
      fbText.addEventListener("blur", () => fbText.removeAttribute("data-focus"));
      fb.addEventListener("submit", e => {
        e.preventDefault();
        fbText.textContent = fbText.value;      // the cloth draws the markup: give it the typed text
        if (fbText.value.trim().length >= 10) {
          fbText.removeAttribute("aria-invalid");
          fbMsg.className = "field__hint";
          fbMsg.textContent = "Thanks. We read every one.";
          return;
        }
        fbText.setAttribute("aria-invalid", "true");
        fbMsg.className = "field__error";
        fbMsg.textContent = "Write at least 10 characters so we can act on it.";
        veil.shake();
      });
      fbText.addEventListener("input", () => {
        veil.cut();
        if (fbText.hasAttribute("aria-invalid")) {
          fbText.removeAttribute("aria-invalid");
          fbMsg.className = "field__hint";
          fbMsg.textContent = "Thanks for taking the time.";
        }
      });
    });
    return () => m.dispose();
  }, []);
  return (
    <div className="demo-textarea in-screen" ref={root}>
      <form className="fb" noValidate>
        <Field as="div">
          <FieldLabel htmlFor="fb-text">Feedback</FieldLabel>
          <div className="shake">
            <div className="cloth shake__cloth" aria-hidden="true"><canvas></canvas></div>
            <div className="shake__body"><Textarea id="fb-text" placeholder="What could be better?" aria-describedby="fb-msg" defaultValue="Meh" /></div>
          </div>
          <div className="fb__foot"><FieldHint id="fb-msg" aria-live="polite">Try sending it as it is.</FieldHint><Button type="submit" className="btn">Send</Button></div>
        </Field>
      </form>
    </div>
  );
}

// the same five screens as the original Textarea page
export default function TextareaDemo() {
  return (
    <Slides labels={["Default", "Auto-grow", "Count", "Error", "Disabled"]}>
      <Variant label="Default">
        <div className="demo-textarea in-screen">
          <Field>
            <FieldLabel>Message</FieldLabel>
            <Textarea placeholder="Write a note to the team…" />
            <FieldHint>Markdown works here.</FieldHint>
          </Field>
        </div>
      </Variant>
      <Variant label="Auto-grow">
        <div className="demo-textarea in-screen">
          <Field>
            <FieldLabel>Comment</FieldLabel>
            <Textarea autoGrow rows={1} placeholder="Leave a comment…" defaultValue="Looks great. One thing:" />
            <FieldHint>Starts as one line and grows as you write.</FieldHint>
          </Field>
        </div>
      </Variant>
      <Variant label="Count">
        <div className="demo-textarea in-screen">
          <Field as="div">
            <FieldLabel htmlFor="bio">Bio</FieldLabel>
            <Textarea id="bio" max={160} aria-describedby="bio-count" defaultValue="Product designer at Acme Studio. Mostly typography and motion; sometimes code. Always looking for the smallest change that" />
            <FieldFoot><FieldHint>Shown on your profile.</FieldHint><FieldCount id="bio-count" /></FieldFoot>
          </Field>
        </div>
      </Variant>
      <Variant label="Error"><Feedback /></Variant>
      <Variant label="Disabled">
        <div className="demo-textarea in-screen">
          <Field>
            <FieldLabel>Release notes</FieldLabel>
            <Textarea disabled defaultValue="v2.4 shipped on Monday. Notes are locked once a release is out." />
            <FieldHint>Locked after release.</FieldHint>
          </Field>
        </div>
      </Variant>
    </Slides>
  );
}
