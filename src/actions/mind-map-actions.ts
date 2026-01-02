// Stub para versión móvil - mind-map-actions

export interface MindMapNode {
  id: string;
  label: string;
  children?: MindMapNode[];
}

export interface CreateMindMapInput {
  topic: string;
  subject: string;
  grade: string;
  depth?: number;
}

export async function createMindMapAction(input: CreateMindMapInput): Promise<MindMapNode> {
  console.log("[Mobile] createMindMapAction called with:", input);
  return {
    id: "root",
    label: input.topic,
    children: [
      { id: "1", label: "Subtema 1", children: [{ id: "1-1", label: "Detalle 1" }] },
      { id: "2", label: "Subtema 2", children: [{ id: "2-1", label: "Detalle 2" }] },
      { id: "3", label: "Subtema 3", children: [{ id: "3-1", label: "Detalle 3" }] },
    ]
  };
}

export async function generateMindMap(input: CreateMindMapInput): Promise<MindMapNode> {
  return createMindMapAction(input);
}

