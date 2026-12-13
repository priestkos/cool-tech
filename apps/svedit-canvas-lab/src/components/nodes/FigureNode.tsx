import { CustomProperty, Node, TextProperty, useNode, type NodeComponentProps } from '@svedit/react'

type FigureNodeData = {
  src: string
  caption: { content: string }
}

export function FigureNode({ path }: NodeComponentProps) {
  const node = useNode<FigureNodeData>(path)

  return (
    <Node path={path} className="lab-figure-wrap">
      <figure className="lab-figure">
        <CustomProperty path={[...path, 'src']} className="lab-figure-image-slot" tag="div">
          <img src={node.src} alt="" className="lab-figure-image" />
        </CustomProperty>
        <figcaption className="lab-figure-caption">
          <TextProperty path={[...path, 'caption']} tag="span" placeholder="Caption" />
        </figcaption>
      </figure>
    </Node>
  )
}