import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

export function AboutPanel() {
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button type="button" variant="outline" size="sm" aria-label="About Pascal Building Lab">
            About
          </Button>
        }
      />
      <SheetContent side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Pascal Building Lab</SheetTitle>
          <SheetDescription>
            Independent offline demo built on published Pascal packages. Not affiliated with pascalorg.
          </SheetDescription>
        </SheetHeader>
        <Card className="border-0 shadow-none">
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            <li>
              <a className="text-primary underline-offset-4 hover:underline" href="https://github.com/pascalorg/editor">
                github.com/pascalorg/editor
              </a>{' '}
              (MIT)
            </li>
            <li>
              <a className="text-primary underline-offset-4 hover:underline" href="https://editor.pascal.app">
                editor.pascal.app
              </a>
            </li>
            <li>
              Source post:{' '}
              <a
                className="text-primary underline-offset-4 hover:underline"
                href="https://x.com/Aurex_Labs23/status/2126327339646935095"
              >
                @Aurex_Labs23 on X
              </a>{' '}
              (aggregator, not official)
            </li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Uses @pascal-app/core, viewer, and nodes renderPlugin only. @pascal-app/editor is intentionally not
            installed.
          </p>
        </Card>
      </SheetContent>
    </Sheet>
  )
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={className}>{children}</div>
}