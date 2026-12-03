import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { Button, Glass, Slider, Switch } from "glisse"
import "glisse/styles.css"
import { createRoot, type Root } from "react-dom/client"
import { act } from "react"

describe("glisse@1.0.0 components", () => {
  let root: Root

  beforeEach(() => {
    const mount = document.createElement("div")
    mount.id = "mount"
    document.body.appendChild(mount)
    root = createRoot(mount)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ""
  })

  test("Glass variants mount", () => {
    act(() => {
      root.render(
        <>
          <Glass data-testid="reg" variant="regular">
            Regular
          </Glass>
          <Glass data-testid="clr" variant="clear" interactive>
            Clear
          </Glass>
        </>,
      )
    })
    expect(document.querySelector('[data-testid="reg"]')?.textContent).toContain("Regular")
    expect(document.querySelector('[data-testid="clr"]')?.textContent).toContain("Clear")
  })

  test("Switch toggles via callback", () => {
    let checked = false
    act(() => {
      root.render(
        <Switch
          checked={checked}
          onCheckedChange={(v) => {
            checked = v
          }}
          aria-label="Test"
        />,
      )
    })
    const el = document.querySelector("button")
    expect(el).toBeTruthy()
    act(() => el?.click())
    expect(checked).toBe(true)
  })

  test("Button renders label", () => {
    act(() => {
      root.render(<Button>Lab</Button>)
    })
    expect(document.body.textContent).toContain("Lab")
  })

  test("Slider accepts value", () => {
    act(() => {
      root.render(<Slider value={55} min={0} max={100} aria-label="Level" readOnly />)
    })
    const input = document.querySelector('input[type="range"]')
    expect(input).toBeTruthy()
    expect((input as HTMLInputElement).value).toBe("55")
  })
})