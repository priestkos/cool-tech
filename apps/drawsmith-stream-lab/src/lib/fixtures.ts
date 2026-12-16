export type DiagramFormat =
  | 'mermaid-flowchart'
  | 'mermaid-sequence'
  | 'mermaid-class'
  | 'plantuml-sequence'
  | 'drawio-simple'

export type StreamFixture = {
  id: DiagramFormat
  label: string
  description: string
  /** Full simulated chat reply text. */
  stream: string
}

const MERMAID_FLOWCHART = `Here is a checkout flow for your app:

\`\`\`mermaid
flowchart LR
  cart[Cart] --> pay{Paid?}
  pay -->|yes| ship[Ship order]
  pay -->|no| remind[Send reminder]
\`\`\`

Let me know if you want error paths too.`

const MERMAID_SEQUENCE = `Sure — a quick login sequence:

\`\`\`mermaid
sequenceDiagram
  actor User
  participant App
  participant Auth
  User->>App: Enter credentials
  App->>Auth: Validate
  Auth-->>App: Token
  App-->>User: Dashboard
\`\`\`

This assumes email + password.`

const MERMAID_CLASS = `Class diagram for a tiny domain:

\`\`\`mermaid
classDiagram
  class Order {
    +id: string
    +total: number
    +submit()
  }
  class Customer {
    +email: string
  }
  Customer "1" --> "*" Order : places
\`\`\`

`

const PLANTUML_SEQUENCE = `PlantUML version of the same handshake:

\`\`\`plantuml
@startuml
actor User
participant App
participant Auth
User -> App: credentials
App -> Auth: validate
Auth --> App: token
App --> User: session
@enduml
\`\`\`
`

const DRAWIO_SIMPLE = `Exported from diagrams.net — paste follows:

<mxfile host="app.diagrams.net">
  <diagram name="Page-1" id="p1">
    <mxGraphModel>
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <mxCell id="2" value="Start" style="rounded=1;whiteSpace=wrap;" vertex="1" parent="1">
          <mxGeometry x="40" y="40" width="100" height="44" as="geometry"/>
        </mxCell>
        <mxCell id="3" value="Done" style="rounded=1;whiteSpace=wrap;" vertex="1" parent="1">
          <mxGeometry x="200" y="40" width="100" height="44" as="geometry"/>
        </mxCell>
        <mxCell id="4" style="edgeStyle=orthogonalEdgeStyle;" edge="1" parent="1" source="2" target="3">
          <mxGeometry relative="1" as="geometry"/>
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
`

export const STREAM_FIXTURES: readonly StreamFixture[] = [
  {
    id: 'mermaid-flowchart',
    label: 'Mermaid flowchart',
    description: 'Checkout flow in a fenced mermaid block inside prose.',
    stream: MERMAID_FLOWCHART,
  },
  {
    id: 'mermaid-sequence',
    label: 'Mermaid sequence',
    description: 'sequenceDiagram with actors and messages.',
    stream: MERMAID_SEQUENCE,
  },
  {
    id: 'mermaid-class',
    label: 'Mermaid class',
    description: 'classDiagram with associations.',
    stream: MERMAID_CLASS,
  },
  {
    id: 'plantuml-sequence',
    label: 'PlantUML sequence',
    description: 'Sequence diagram in a plantuml fence.',
    stream: PLANTUML_SEQUENCE,
  },
  {
    id: 'drawio-simple',
    label: 'draw.io',
    description: 'Minimal mxfile in a drawio fence.',
    stream: DRAWIO_SIMPLE,
  },
]

export function fixtureById(id: DiagramFormat): StreamFixture {
  const found = STREAM_FIXTURES.find((f) => f.id === id)
  if (!found) throw new Error(`Unknown fixture: ${id}`)
  return found
}