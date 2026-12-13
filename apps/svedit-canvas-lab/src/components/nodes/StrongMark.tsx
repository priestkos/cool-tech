import type { MarkComponentProps } from '@svedit/react'

export function StrongMark({ content }: MarkComponentProps) {
  return <strong className="lab-strong">{content}</strong>
}