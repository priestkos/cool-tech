import { writeDesignMarkdown } from '@open-pencil/core/io/formats/design-md'
import type { SceneGraph } from '@open-pencil/scene-graph'

export async function exportDesignMarkdown(graph: SceneGraph): Promise<string> {
  const result = await writeDesignMarkdown(graph)
  return result.markdown
}