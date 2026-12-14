function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `family-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createFamilyNode(ownerNodeId, id, x, y, partnerOfNodeId = ownerNodeId) {
  return {
    id,
    type: 'single',
    gender: 'unknown',
    isRoot: false,
    parentId: null,
    familyRootId: ownerNodeId,
    familyPartnerOf: partnerOfNodeId,
    collapsed: false,
    x,
    y,
    people: [{ id: `${id}-person-${createId()}`, name: '', img: '' }],
    color: '',
    description: '',
    group: '',
  };
}
