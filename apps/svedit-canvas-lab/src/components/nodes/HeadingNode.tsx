import { Node, TextProperty, type NodeComponentProps } from '@svedit/react'

export function HeadingNode({ path }: NodeComponentProps) {
  return (
    <Node path={path} className="lab-heading-wrap">
      <TextProperty
        tag="h2"
        path={[...path, 'content']}
        className="lab-heading"
        placeholder="Heading"
      />
    </Node>
  )
}