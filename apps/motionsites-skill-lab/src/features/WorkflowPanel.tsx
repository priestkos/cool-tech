import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { getSection, type SectionId } from "@/lib/sections"
import { getWorkflowStep, WORKFLOW_STEPS } from "@/lib/workflow-steps"

type Props = {
  sectionId: SectionId
}

export function WorkflowPanel({ sectionId }: Props) {
  const section = getSection(sectionId)
  const activeStep = getWorkflowStep(section.workflowStepId)

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-sm">
      <CardHeader className="space-y-2">
        <Badge variant="secondary" className="w-fit">
          Skill workflow
        </Badge>
        <CardTitle className="text-base font-medium tracking-tight">
          Reference design → page
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Steps from vendored <code className="text-xs">SKILL.md</code> (MIT). Active
          section: <span className="text-foreground">{section.title}</span>.
        </p>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[min(52vh,28rem)] pr-3">
          <ol className="space-y-4">
            {WORKFLOW_STEPS.map((step) => {
              const isActive = step.id === section.workflowStepId
              return (
                <li
                  key={step.id}
                  className={`rounded-lg border p-3 ${isActive ? "border-primary/40 bg-primary/5" : "border-border/50"}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium">
                      {step.step}. {step.title}
                    </p>
                    {isActive ? (
                      <Badge variant="default" className="text-[10px]">
                        highlighted
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-2 text-xs italic leading-relaxed text-muted-foreground">
                    “{step.skillQuote}”
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-foreground/80">
                    {step.summary}
                  </p>
                </li>
              )
            })}
          </ol>
        </ScrollArea>
        {activeStep ? (
          <p className="mt-4 text-xs text-muted-foreground">
            Patterns for this hero: {section.skillPatterns.join(" · ")}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}