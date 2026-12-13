import { Node, NodeArrayProperty, type NodeComponentProps } from '@svedit/react'

export function PageNode({ path }: NodeComponentProps) {
  return (
    <Node path={path} className="lab-page">
      <NodeArrayProperty path={[...path, 'body']} className="lab-page-body" tag="div" />
    </Node>
  )
}