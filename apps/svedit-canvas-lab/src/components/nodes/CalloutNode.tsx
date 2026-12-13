import { Node, TextProperty, useNode, type NodeComponentProps } from '@svedit/react'
import { cn } from '../../lib/utils.ts'

type CalloutNodeData = {
  tone: 'info' | 'success' | 'warn'
}

export function CalloutNode({ path }: NodeComponentProps) {
  const node = useNode<CalloutNodeData>(path)

  return (
    <Node
      path={path}
      className={cn('lab-callout', `lab-callout-${node.tone}`)}
      data-tone={node.tone}
    >
      <p className="lab-callout-label">Callout · {node.tone}</p>
      <TextProperty path={[...path, 'body']} tag="div" className="lab-callout-body" placeholder="Callout text" />
    </Node>
  )
}