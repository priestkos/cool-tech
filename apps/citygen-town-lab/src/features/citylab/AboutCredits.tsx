import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

export function AboutCredits() {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>About</SheetTrigger>
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Citygen Town Lab</SheetTitle>
          <SheetDescription>
            Independent demo built on the real npm package{" "}
            <code className="text-xs">citygen@0.1.0</code> (MIT). Not affiliated with the upstream
            author.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-4 pb-6 text-sm text-muted-foreground">
          <p>
            Procedural towns for three.js: streets, blocks, districts, sidewalks, lane markings, and
            buildings from a single seed.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <a
                className="text-primary underline-offset-2 hover:underline"
                href="https://github.com/hxtnv/citygen"
                target="_blank"
                rel="noreferrer"
              >
                github.com/hxtnv/citygen
              </a>
            </li>
            <li>
              <a
                className="text-primary underline-offset-2 hover:underline"
                href="https://hxtnv.github.io/citygen/"
                target="_blank"
                rel="noreferrer"
              >
                Live upstream demo
              </a>
            </li>
            <li>
              <a
                className="text-primary underline-offset-2 hover:underline"
                href="https://x.com/hxtnv44/status/2125687731535622460"
                target="_blank"
                rel="noreferrer"
              >
                Launch post on X
              </a>
            </li>
          </ul>
          <p>See THIRD_PARTY_LICENSES in the app folder for MIT notices.</p>
        </div>
      </SheetContent>
    </Sheet>
  )
}