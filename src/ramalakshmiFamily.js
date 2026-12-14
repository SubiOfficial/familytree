export const ramalakshmiFamily = {
  familyTree: {
    root: {
      id: 'family_001',
      type: 'couple',
      position: 'main',
      members: [
        { id: 'person_001', name: 'Krishnan', gender: 'male' },
        { id: 'person_002', name: 'Karuppayammal', gender: 'female' },
      ],
      children: [
        {
          id: 'family_002',
          type: 'couple',
          members: [
            { id: 'person_003', name: 'Rama Lakshmi', gender: 'female' },
            { id: 'person_004', name: 'Karuppa Samy', gender: 'male' },
          ],
          children: [
            {
              id: 'person_007',
              name: 'Backiya Lakshmi',
              gender: 'female',
              partner: null,
              children: [],
            },
            {
              id: 'person_008',
              name: 'Gnana Subramaniyam',
              gender: 'male',
              partner: null,
              children: [],
            },
          ],
        },
        {
          id: 'family_003',
          type: 'couple',
          members: [
            { id: 'person_005', name: 'Lakshmanan', gender: 'male' },
            { id: 'person_006', name: 'Backiyam', gender: 'female' },
          ],
          children: [
            {
              id: 'person_009',
              name: 'Deva Dharshini',
              gender: 'female',
              partner: null,
              children: [],
            },
            {
              id: 'person_010',
              name: 'Dhivya Dharshini',
              gender: 'female',
              partner: null,
              children: [],
            },
          ],
        },
      ],
    },
  },
  additionalCouples: [
    {
      id: 'family_004',
      type: 'couple',
      position: 'right_of_family_001',
      members: [
        { id: 'person_011', name: 'Gnaniyar', gender: 'male' },
        { id: 'person_012', name: 'Backiyam', gender: 'female' },
      ],
      children: [],
    },
  ],
};

export function isValidRamalakshmiFamily(value) {
  const root = value?.familyTree?.root;
  if (!root || typeof root !== 'object') return false;
  const ids = new Set();
  const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 100 && !ids.has(id);
  const validOffset = node => (
    (node.offsetX === undefined || Number.isFinite(node.offsetX))
    && (node.offsetY === undefined || Number.isFinite(node.offsetY))
    && (node.position === undefined || (
      typeof node.position === 'string' && node.position.length <= 100
    ))
  );
  const visitMember = member => {
    if (!member || typeof member !== 'object' || !validId(member.id)) return false;
    if (typeof member.name !== 'string' || member.name.length > 200) return false;
    if (member.gender !== undefined && !['male', 'female', 'unknown'].includes(member.gender)) return false;
    if (member.img !== undefined && (typeof member.img !== 'string' || member.img.length > 3_600_000)) return false;
    ids.add(member.id);
    return true;
  };
  const visitPerson = (person, depth) => {
    if (depth > 20 || !person || typeof person !== 'object' || !validId(person.id)) return false;
    if (typeof person.name !== 'string' || person.name.length > 200 || !validOffset(person)) return false;
    if (person.gender !== undefined && !['male', 'female', 'unknown'].includes(person.gender)) return false;
    ids.add(person.id);
    if (person.partner != null && !visitMember(person.partner)) return false;
    if (person.children !== undefined && !Array.isArray(person.children)) return false;
    return (person.children || []).every(child => visitPerson(child, depth + 1));
  };
  const visitFamily = (family, depth) => {
    if (
      depth > 20
      || !family
      || typeof family !== 'object'
      || family.type !== 'couple'
      || !validId(family.id)
      || !validOffset(family)
      || !Array.isArray(family.members)
      || family.members.length < 1
      || family.members.length > 8
      || !Array.isArray(family.children)
      || (family.collapsed !== undefined && typeof family.collapsed !== 'boolean')
    ) return false;
    ids.add(family.id);
    if (!family.members.every(visitMember)) return false;
    return family.children.every(child => (
      child?.type === 'couple'
        ? visitFamily(child, depth + 1)
        : visitPerson(child, depth + 1)
    ));
  };

  return visitFamily(root, 0)
    && (root.sideFamilies === undefined
      || (Array.isArray(root.sideFamilies) && root.sideFamilies.every(family => visitFamily(family, 1))))
    && (value.additionalCouples === undefined
      || (Array.isArray(value.additionalCouples)
        && value.additionalCouples.every(family => visitFamily(family, 1))));
}

export function normalizeRamalakshmiFamily(value) {
  const normalized = JSON.parse(JSON.stringify(value));
  const root = normalized.familyTree.root;
  if (!Object.prototype.hasOwnProperty.call(normalized, 'additionalCouples')) {
    normalized.additionalCouples = Array.isArray(root.sideFamilies)
      ? root.sideFamilies
      : JSON.parse(JSON.stringify(ramalakshmiFamily.additionalCouples));
  }
  normalized.additionalCouples = normalized.additionalCouples.map(family => (
    family.position === undefined
      ? { ...family, position: `right_of_${root.id}` }
      : family
  ));
  delete root.sideFamilies;
  return normalized;
}

export function updateRamalakshmiEntity(entity, id, update) {
  if (entity.id === id) return update(entity);
  return {
    ...entity,
    children: (entity.children || []).map(child => (
      updateRamalakshmiEntity(child, id, update)
    )),
    ...(Array.isArray(entity.sideFamilies) && {
      sideFamilies: entity.sideFamilies.map(family => (
        updateRamalakshmiEntity(family, id, update)
      )),
    }),
  };
}

export function updateRamalakshmiCardMember(root, cardId, index, person) {
  if (root.type === 'couple' && root.id === cardId) {
    return {
      ...root,
      members: root.members.map((member, memberIndex) => (
        memberIndex === index ? { ...member, ...person, id: member.id } : member
      )),
    };
  }
  if (root.type === 'couple') {
    return {
      ...root,
      children: root.children.map(child => (
        updateRamalakshmiCardMember(child, cardId, index, person)
      )),
      ...(Array.isArray(root.sideFamilies) && {
        sideFamilies: root.sideFamilies.map(family => (
          updateRamalakshmiCardMember(family, cardId, index, person)
        )),
      }),
    };
  }
  if (root.id === cardId) {
    if (index === 0) {
      return {
        ...root,
        ...person,
        id: root.id,
        partner: root.partner,
        children: root.children,
      };
    }
    if (index === 1 && root.partner) {
      return {
        ...root,
        partner: { ...root.partner, ...person, id: root.partner.id },
      };
    }
  }
  return {
    ...root,
    children: (root.children || []).map(child => (
      updateRamalakshmiCardMember(child, cardId, index, person)
    )),
    ...(Array.isArray(root.sideFamilies) && {
      sideFamilies: root.sideFamilies.map(family => (
        updateRamalakshmiCardMember(family, cardId, index, person)
      )),
    }),
  };
}

export function removeRamalakshmiEntity(root, id) {
  return {
    ...root,
    children: (root.children || [])
      .filter(child => child.id !== id)
      .map(child => removeRamalakshmiEntity(child, id)),
    ...(Array.isArray(root.sideFamilies) && {
      sideFamilies: root.sideFamilies
        .filter(family => family.id !== id)
        .map(family => removeRamalakshmiEntity(family, id)),
    }),
  };
}

export function createRamalakshmiPerson(name = 'Add Name') {
  const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `person_${crypto.randomUUID()}`
    : `person_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  return { id, name, gender: 'unknown', partner: null, children: [] };
}
