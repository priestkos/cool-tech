import { Node, TextProperty, type NodeComponentProps } from '@svedit/react'

export function ParagraphNode({ path }: NodeComponentProps) {
  return (
    <Node path={path} className="lab-paragraph-wrap">
      <TextProperty
        tag="p"
        path={[...path, 'content']}
        className="lab-paragraph"
        placeholder="Paragraph"
      />
    </Node>
  )
}