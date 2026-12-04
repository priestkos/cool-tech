import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"

export function AboutPanel() {
  return (
    <ScrollArea className="max-h-[min(70vh,520px)] pr-3">
      <div className="space-y-4 text-sm text-muted-foreground">
        <div>
          <h2 className="font-semibold text-foreground">OpenBone Player Lab</h2>
          <p className="mt-1">
            Independent cool-tech demo using the published{" "}
            <code className="text-xs">@openbone/player@0.4.13</code> package (MIT). Not
            affiliated with UXCentury.
          </p>
        </div>
        <Separator />
        <AboutSection
          title="What is OpenBone?"
          body="Open-source 2D skeletal animation with Spine-style rigging, Rive-style state machines, and a web player."
          links={[
            ["Project", "https://github.com/UXCentury/open-bone"],
            ["Site", "https://openbone.io/"],
            ["npm", "https://www.npmjs.com/package/@openbone/player"],
            ["v0.4.13 release", "https://github.com/UXCentury/open-bone/releases/tag/v0.4.13"],
          ]}
        />
        <Separator />
        <div>
          <h3 className="font-medium text-foreground">This lab</h3>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>ESM imports through Vite — not <code className="text-xs">@openbone/player/bundle</code> or esbuild.</li>
            <li>Sample rigs from git tag v0.4.13 (commit 37ce937), verified SHA-256.</li>
            <li>Example skins ship only <code className="text-xs">default</code>.</li>
            <li>WebGL renderer with honest Canvas 2D fallback when WebGL2 is unavailable.</li>
            <li>Works offline; assets and QuickJS wasm are served locally.</li>
          </ul>
        </div>
        <Separator />
        <AboutSection
          title="Licenses"
          body="OpenBone packages (MIT), quickjs-emscripten (MIT, Jake Teton-Landis), earcut (ISC). See THIRD_PARTY_LICENSES.md and assets/*/LICENSE.md in the repo."
          links={[]}
        />
      </div>
    </ScrollArea>
  )
}

function AboutSection(props: {
  title: string
  body: string
  links: Array<[string, string]>
}) {
  return (
    <div>
      <h3 className="font-medium text-foreground">{props.title}</h3>
      <p className="mt-1">{props.body}</p>
      {props.links.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {props.links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline-offset-4 hover:underline"
            >
              {label}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}