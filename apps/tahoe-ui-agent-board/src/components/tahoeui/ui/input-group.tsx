"use client";
import {
  useRef,
  useState,
  useMemo,
  createContext,
  useContext,
  forwardRef,
  type ReactNode,
  type HTMLAttributes,
  type InputHTMLAttributes,
} from "react";
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { useIcons, type IconComponent } from "../lib/icon-context";
import { cn } from "../lib/utils";
import { fontWeights } from "../lib/font-weight";
import { useShape } from "../lib/shape-context";
import { SizeProvider, useSize, type SizeVariant } from "../lib/size-context";
import { useFluidHover, useRegisterFluidHoverItem } from "../hooks/use-fluid-hover";
import { useTouchPrimary } from "../hooks/use-touch-primary";
import { FluidHoverHighlight } from "./fluid-hover-highlight";

// ---------------------------------------------------------------------------
// InputGroup stacks labelled text fields that share one fluid hover scope.
// Each field keeps the Select trigger's hairline: a fixed --border ring at
// rest, the hover fill on the field under the pointer, and a darker neutral
// ring while focused. Only the fill moves; labels and errors stay outside it.
// ---------------------------------------------------------------------------

interface InputGroupContextValue {
  registerItem: (index: number, element: HTMLElement | null) => void;
  activeIndex: number | null;
}

const InputGroupContext = createContext<InputGroupContextValue | null>(null);

function useInputGroup() {
  const ctx = useContext(InputGroupContext);
  if (!ctx)
    throw new Error("useInputGroup must be used within an InputGroup");
  return ctx;
}

interface InputGroupProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Pins the group's fields to one step of the size ladder (default 36px,
   *  compact 28px). Omitted, they follow the surrounding SizeProvider. */
  size?: SizeVariant;
}

const InputGroup = forwardRef<HTMLDivElement, InputGroupProps>(
  ({ children, size, className, ...props }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);

    const hover = useFluidHover(containerRef, { nearest: true, gapClick: false });
    const { activeIndex, handlers, registerItem } = hover;
    const touch = useTouchPrimary();
    const shape = useShape();

    const contextValue = useMemo(
      () => ({ registerItem, activeIndex: touch ? null : activeIndex }),
      [registerItem, activeIndex, touch]
    );

    const group = (
      <InputGroupContext.Provider value={contextValue}>
        <div
          ref={(node) => {
            (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          onMouseEnter={handlers.onMouseEnter}
          onMouseMove={handlers.onMouseMove}
          onMouseLeave={handlers.onMouseLeave}
          // `relative` makes this div the fields' offsetParent — the fluid hover
          // hook measures items via offsetTop and compares against
          // container-relative mouse coords, so the two coordinate spaces must
          // share this origin (same as every other fluid hover consumer).
          className={cn("group/fields relative isolate flex flex-col gap-3 w-72 max-w-full", className)}
          {...props}
        >
          <FluidHoverHighlight hover={hover} hidden={touch} className={cn("-z-10 group-has-[[data-hide-fill]]/fields:invisible", shape.input)} />
          {children}
        </div>
      </InputGroupContext.Provider>
    );

    // A size prop pins every field in the group to one ladder step.
    return size ? <SizeProvider size={size}>{group}</SizeProvider> : group;
  }
);

InputGroup.displayName = "InputGroup";

interface InputFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "index" | "defaultValue"> {
  label: string;
  /** Keep the label for assistive tech but don't render it — for inline
   *  fields (a toolbar search) where the placeholder carries the meaning. */
  labelHidden?: boolean;
  placeholder?: string;
  icon?: IconComponent;
  index: number;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  className?: string;
}

const InputField = forwardRef<HTMLDivElement, InputFieldProps>(
  (
    {
      label,
      labelHidden,
      placeholder,
      icon: Icon,
      index,
      value,
      onChange,
      error,
      disabled,
      className,
      ...props
    },
    ref
  ) => {
    const internalRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const { registerItem, activeIndex } = useInputGroup();
    const [isFocused, setIsFocused] = useState(false);
    const shape = useShape();
    const sizeClasses = useSize();
    const compact = sizeClasses.variant === "compact";
    const AlertIcon = useIcons()["circle-alert"];

    useRegisterFluidHoverItem(registerItem, index, internalRef);

    // Lit when nearest the pointer OR focused, so tabbing through the form
    // shows the same cue as hovering it.
    const isActive = activeIndex === index;
    const labelActive = isActive || isFocused;

    const handleFocus = () => {
      setIsFocused(true);
    };

    const handleBlur = () => {
      setIsFocused(false);
    };

    // The ring never moves at rest, like the Select trigger's border. Focus
    // darkens it to a neutral 40% and wins over the error tint while the
    // value is being fixed; hover only adds the fill.
    const ringClass = isFocused && !disabled
      ? "ring-foreground/40"
      : error
        ? "ring-destructive/50"
        : "ring-border";

    return (
      // Field wires the label, the error's description and aria-invalid.
      <Field
        ref={ref}
        invalid={!!error}
        disabled={disabled}
        className={cn(
          "flex flex-col gap-1 cursor-text",
          disabled && "opacity-50 pointer-events-none",
          className
        )}
      >
        {/* Label — sr-only when hidden so the field keeps its accessible
            name and the htmlFor wiring. */}
        <FieldLabel
          className={cn(
            labelHidden ? "sr-only" : "inline-grid",
            sizeClasses.text
          )}
        >
          {/* An invisible semibold copy shares the grid cell and reserves the
              bold width, so a heavier label never shifts the layout. */}
          <span
            className="col-start-1 row-start-1 invisible"
            style={{ fontVariationSettings: fontWeights.semibold }}
            aria-hidden="true"
          >
            {label}
          </span>
          <span
            className={cn(
              "col-start-1 row-start-1",
              error ? "text-destructive" : "text-muted-foreground"
            )}
            style={{
              fontVariationSettings: fontWeights.normal,
            }}
          >
            {label}
          </span>
        </FieldLabel>

        {/* Input container */}
        <div
          ref={internalRef}
          data-hide-fill={isActive && (isFocused || disabled) ? "" : undefined}
          onMouseDown={(e) => {
            // The old wrapper was one big <label>, so a click anywhere (icon,
            // padding) focused the input. Keep that, without disturbing the
            // input's own caret placement.
            if (e.target === inputRef.current) return;
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className={cn(
            // Fixed height (was py-2 around the line box) so the field sits
            // exactly on the ladder's control height.
            `flex items-center ${sizeClasses.gap} ${shape.input} ${sizeClasses.px} ${sizeClasses.control} ring-1 ring-inset transition-[color,background-color,border-radius,box-shadow] duration-80`,
            ringClass
          )}
        >
          {/* The icon wakes with the field: muted → foreground and stroke
              1.5 → 2 over 80ms. */}
          {Icon && (
            <Icon
              size={sizeClasses.icon}
              strokeWidth={labelActive ? 2 : 1.5}
              className={cn(
                "shrink-0 transition-[color,stroke-width] duration-80",
                labelActive
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            />
          )}
          <Input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder={placeholder}
            className={cn(
              "w-full rounded-none bg-transparent text-foreground placeholder:text-muted-foreground outline-none font-[inherit]",
              sizeClasses.field
            )}
            style={{ fontVariationSettings: fontWeights.normal }}
            {...props}
          />
        </div>

        {/* Error message: `match` pins it visible while the controlled
            `error` prop stands. Flush with the label above. */}
        {error && (
          <FieldError
            match
            className={cn(
              "flex items-center text-destructive",
              sizeClasses.gap,
              sizeClasses.type.caption
            )}
            style={{ fontVariationSettings: fontWeights.normal }}
          >
            <AlertIcon size={compact ? 12 : 14} strokeWidth={1.75} className="shrink-0" aria-hidden />
            {error}
          </FieldError>
        )}
      </Field>
    );
  }
);

InputField.displayName = "InputField";

export { InputGroup, InputField };
export default InputGroup;
