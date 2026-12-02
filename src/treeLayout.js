export function getDescendantIds(nodeId, nodes) {
  const ids = [];
  for (const node of nodes) {
    if (node.parentId === nodeId) {
      ids.push(node.id);
      ids.push(...getDescendantIds(node.id, nodes));
    }
  }
  return ids;
}

export function reorderSiblingNodesByBirthOrder(nodes, parentId) {
  const siblings = nodes.filter(node => node.parentId === parentId);
  if (siblings.length < 2) return nodes;

  const positions = [...siblings].sort((a, b) => a.x - b.x || a.y - b.y);
  const positionIndex = new Map(positions.map((node, index) => [node.id, index]));
  const ordered = [...siblings].sort((a, b) => {
    const aOrder = Number.isSafeInteger(a.birthOrder) && a.birthOrder > 0
      ? a.birthOrder
      : Number.POSITIVE_INFINITY;
    const bOrder = Number.isSafeInteger(b.birthOrder) && b.birthOrder > 0
      ? b.birthOrder
      : Number.POSITIVE_INFINITY;

    return aOrder === bOrder
      ? positionIndex.get(a.id) - positionIndex.get(b.id)
      : aOrder - bOrder;
  });

  const positionDeltas = new Map();
  ordered.forEach((node, index) => {
    const destination = positions[index];
    const delta = { x: destination.x - node.x, y: destination.y - node.y };
    if (delta.x === 0 && delta.y === 0) return;

    for (const id of [node.id, ...getDescendantIds(node.id, nodes)]) {
      positionDeltas.set(id, delta);
    }
  });

  return nodes.map(node => {
    const delta = positionDeltas.get(node.id);
    return delta ? { ...node, x: node.x + delta.x, y: node.y + delta.y } : node;
  });
}
