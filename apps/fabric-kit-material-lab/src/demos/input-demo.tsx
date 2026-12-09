
import * as React from "react";
import { Field, FieldLabel, FieldHint, Input, InputGroup, InputGroupInput, PasswordStrength } from "@/components/fabricui/input";
import { Button } from "@/components/fabricui/button";
import { Slides, Variant } from "@/components/docs/slides";
import { ClothDrop } from "@/lib/fabricui/cloth-drop";
import { mount } from "@/lib/fabricui/mount";
import "./input-demo.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

// Hugeicons, as on the original page
const Svg = ({ className = "icon", d }: { className?: string; d: string[] }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">{d.map(p => <path key={p} d={p} />)}</svg>
);
const SEARCH = ["M17 17L21 21", "M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z"];
const MAIL = ["M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6", "M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z"];
const EYE = ["M21.544 11.045C21.848 11.4713 22 11.6845 22 12C22 12.3155 21.848 12.5287 21.544 12.955C20.1779 14.8706 16.6892 19 12 19C7.31078 19 3.8221 14.8706 2.45604 12.955C2.15201 12.5287 2 12.3155 2 12C2 11.6845 2.15201 11.4713 2.45604 11.045C3.8221 9.12944 7.31078 5 12 5C16.6892 5 20.1779 9.12944 21.544 11.045Z", "M15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12Z"];
const EYE_OFF = ["M19.439 15.439C20.3636 14.5212 21.0775 13.6091 21.544 12.955C21.848 12.5287 22 12.3155 22 12C22 11.6845 21.848 11.4713 21.544 11.045C20.1779 9.12944 16.6892 5 12 5C11.0922 5 10.2294 5.15476 9.41827 5.41827M6.74742 6.74742C4.73118 8.1072 3.24215 9.94266 2.45604 11.045C2.15201 11.4713 2 11.6845 2 12C2 12.3155 2.15201 12.5287 2.45604 12.955C3.8221 14.8706 7.31078 19 12 19C13.9908 19 15.7651 18.2557 17.2526 17.2526", "M9.85786 10C9.32783 10.53 9 11.2623 9 12.0711C9 13.6887 10.3113 15 11.9289 15C12.7377 15 13.47 14.6722 14 14.1421", "M3 3L21 21"];

/** The field that shakes: a ClothDrop on the `.shake` wrapper, as on the original page. */
function shakeVeil(shaker: HTMLElement) {
  return new ClothDrop({
    root: shaker,
    body: shaker.querySelector(".shake__body"),
    inner: shaker.querySelector(".shake__body"),
    stage: shaker.querySelector(".shake__cloth"),
    canvas: shaker.querySelector(".shake__cloth canvas"),
    onHidden: undefined,
    tuck: 0,
  });
}

/* Password: show / hide, and how strong it is */
function Password() {
  const [value, setValue] = React.useState("correct horse battery");
  const [show, setShow] = React.useState(false);
  return (
    <div className="demo-input in-screen">
      <Field>
        <FieldLabel>Password</FieldLabel>
        <InputGroup><InputGroupInput type={show ? "text" : "password"} defaultValue="correct horse battery" autoComplete="off" id="pw" onInput={e => setValue(e.currentTarget.value)} /><Button variant="ghost" size="sm" className="btn pw-toggle" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}><Svg className="icon pw-show" d={EYE} /><Svg className="icon pw-hide" d={EYE_OFF} /></Button></InputGroup>
      </Field>
      <PasswordStrength value={value} />
    </div>
  );
}

/**
 * OTP: one real input under six drawn cells. Typing (or pasting, or an SMS
 * autofill) fills the cells; the next one to fill shows the ring and caret.
 * All six in: the demo code verifies, anything else shakes like cloth.
 */
function Otp() {
  const root = React.useRef<HTMLDivElement>(null);
  useIsoLayoutEffect(() => {
    const m = mount(() => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      const otp = q("#otp"), otpIn = q<HTMLInputElement>("#otp-input");
      const cells = [...otp.querySelectorAll<HTMLElement>(".otp__cell")], otpMsg = q("#otp-msg");
      const otpShake = q(".otp-shake");
      const otpVeil = shakeVeil(otpShake);
      let shown = "";
      function paintOtpCell(cell: HTMLElement, digit: string) {
        cell.replaceChildren();
        if (!digit) return;
        const bold = document.createElement("b");
        bold.textContent = digit;
        cell.append(bold);
      }
      function paintOtp() {
        const v = otpIn.value, focused = document.activeElement === otpIn;
        cells.forEach((c, i) => {
          const d = v[i] || "";
          // only a newly typed digit pops in; the rest stay put
          if ((shown[i] || "") !== d) paintOtpCell(c, d);
          c.toggleAttribute("data-active", focused && i === Math.min(v.length, 5) && v.length < 6);
        });
        shown = v;
      }
      otpIn.addEventListener("input", () => {
        otpVeil.cut();
        otpIn.value = otpIn.value.replace(/\D/g, "").slice(0, 6);
        if (otpIn.hasAttribute("aria-invalid")) {
          otpIn.removeAttribute("aria-invalid");
          cells.forEach(c => c.removeAttribute("data-invalid"));
          otpMsg.className = "field__hint";
          otpMsg.textContent = "Sent to mira@acme.studio. The demo code is 428193.";
        }
        paintOtp();
        if (otpIn.value.length === 6) checkOtp();
      });
      otpIn.addEventListener("focus", paintOtp);
      otpIn.addEventListener("blur", paintOtp);
      // the caret always sits at the end: arrows and clicks don't move it mid-code
      otpIn.addEventListener("select", () => otpIn.setSelectionRange(otpIn.value.length, otpIn.value.length));
      function checkOtp() {
        if (otpIn.value === "428193") {
          otpIn.disabled = true;
          paintOtp();
          // each box gets a green line traced from its top middle all the way round
          cells.forEach((c, i) => {
            const w = c.offsetWidth, h = c.offsetHeight, s = 0.75;
            const r = Math.min(parseFloat(getComputedStyle(c).borderRadius) || 0, w / 2, h / 2) - s;
            const d = `M ${w / 2} ${s} H ${w - s - r} A ${r} ${r} 0 0 1 ${w - s} ${s + r} V ${h - s - r} A ${r} ${r} 0 0 1 ${w - s - r} ${h - s} ` +
                      `H ${s + r} A ${r} ${r} 0 0 1 ${s} ${h - s - r} V ${s + r} A ${r} ${r} 0 0 1 ${s + r} ${s} Z`;
            c.style.setProperty("--i", String(i));
            const ring = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            ring.setAttribute("class", "otp__ring");
            ring.setAttribute("viewBox", `0 0 ${w} ${h}`);
            ring.setAttribute("aria-hidden", "true");
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("pathLength", "1");
            path.setAttribute("d", d);
            ring.append(path);
            c.append(ring);
            c.setAttribute("data-done", "");
          });
          otpMsg.className = "field__success";
          otpMsg.textContent = "Verified. You're in.";
          return;
        }
        otpIn.setAttribute("aria-invalid", "true");
        cells.forEach(c => c.setAttribute("data-invalid", ""));
        otpMsg.className = "field__error";
        otpMsg.textContent = "That code didn't match. Check it and try again.";
        otpVeil.shake();
        // ready for another go: the next digit typed starts over
        otpIn.addEventListener("beforeinput", function restart(e) {
          if (e.inputType && e.inputType.startsWith("insert") && otpIn.value.length === 6) { otpIn.value = ""; shown = ""; cells.forEach(c => c.replaceChildren()); }
        }, { once: true });
      }
    });
    return () => m.dispose();
  }, []);
  return (
    <div className="demo-input in-screen" ref={root}>
      <Field as="div">
        <FieldLabel htmlFor="otp-input">Verification code</FieldLabel>
        <div className="shake otp-shake">
          <div className="cloth shake__cloth" aria-hidden="true"><canvas></canvas></div>
          <div className="otp" id="otp">
            <div className="otp__cells shake__body" aria-hidden="true"><span className="otp__cell" data-active=""></span><span className="otp__cell"></span><span className="otp__cell"></span><span className="otp__cell"></span><span className="otp__cell"></span><span className="otp__cell"></span></div>
            <input className="otp__input" id="otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]*" aria-describedby="otp-msg" />
          </div>
        </div>
        <FieldHint id="otp-msg" aria-live="polite">Sent to mira@acme.studio. The demo code is 428193.</FieldHint>
      </Field>
    </div>
  );
}

/**
 * Newsletter: checks the email on submit. Not valid: the field turns red,
 * says why, and shakes like cloth. Valid: it says thanks. Typing again clears
 * the error (and hands straight back to the live field if it's still moving).
 */
function Newsletter() {
  const root = React.useRef<HTMLDivElement>(null);
  useIsoLayoutEffect(() => {
    const m = mount(() => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      const form = q(".sub"), email = q<HTMLInputElement>("#sub-email"), msg = q("#sub-msg");
      const shaker = q(".shake");
      const veil = shakeVeil(shaker);
      // the cloth draws the real markup, so mirror what CSS can't see: focus and the typed value
      email.addEventListener("focus", () => email.setAttribute("data-focus", ""));
      email.addEventListener("blur", () => email.removeAttribute("data-focus"));
      const valid = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
      form.addEventListener("submit", e => {
        e.preventDefault();
        email.setAttribute("value", email.value);
        if (valid(email.value)) {
          email.removeAttribute("aria-invalid");
          msg.className = "field__hint";
          msg.textContent = "You're on the list. See you next month.";
          return;
        }
        email.setAttribute("aria-invalid", "true");
        msg.className = "field__error";
        msg.textContent = "Enter a full email, like mira@acme.studio";
        veil.shake();
      });
      email.addEventListener("input", () => {
        veil.cut();
        if (email.hasAttribute("aria-invalid")) {
          email.removeAttribute("aria-invalid");
          msg.className = "field__hint";
          msg.textContent = "One email a month.";
        }
      });
    });
    return () => m.dispose();
  }, []);
  return (
    <div className="demo-input in-screen" ref={root}>
      <form className="sub" noValidate>
        <Field as="div">
          <FieldLabel htmlFor="sub-email">Join the newsletter</FieldLabel>
          <div className="sub__row">
            <div className="shake">
              <div className="cloth shake__cloth" aria-hidden="true"><canvas></canvas></div>
              <InputGroup className="shake__body"><InputGroupInput id="sub-email" type="email" defaultValue="mira@acme" autoComplete="off" aria-describedby="sub-msg" /></InputGroup>
            </div>
            <Button type="submit" className="btn">Subscribe</Button>
          </div>
          <FieldHint id="sub-msg" aria-live="polite">One email a month. Try subscribing as it is.</FieldHint>
        </Field>
      </form>
    </div>
  );
}

// the same six screens as the original Input page
export default function InputDemo() {
  return (
    <Slides labels={["Default", "With icon", "Password", "Code", "Error", "Disabled"]}>
      <Variant label="Default">
        <div className="demo-input in-screen">
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input placeholder="Mira Chen" autoComplete="off" />
            <FieldHint>As it appears on your invoices.</FieldHint>
          </Field>
        </div>
      </Variant>
      <Variant label="With icon">
        <div className="demo-input in-screen">
          <Field>
            <FieldLabel>Search</FieldLabel>
            <InputGroup><Svg d={SEARCH} /><InputGroupInput placeholder="Search files" autoComplete="off" /><kbd>⌘K</kbd></InputGroup>
          </Field>
          <Field>
            <FieldLabel>Email</FieldLabel>
            <InputGroup><Svg d={MAIL} /><InputGroupInput type="email" placeholder="you@studio.com" autoComplete="off" /></InputGroup>
          </Field>
        </div>
      </Variant>
      <Variant label="Password"><Password /></Variant>
      <Variant label="Code"><Otp /></Variant>
      <Variant label="Error"><Newsletter /></Variant>
      <Variant label="Disabled">
        <div className="demo-input in-screen">
          <Field>
            <FieldLabel>Workspace URL</FieldLabel>
            <Input defaultValue="acme.studio/mira" disabled />
            <FieldHint>Ask an owner to change this.</FieldHint>
          </Field>
        </div>
      </Variant>
    </Slides>
  );
}
