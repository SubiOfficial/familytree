import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import SingleCard from './SingleCard.jsx';
import PartnerCard from './PartnerCard.jsx';
import ContextMenu from './ContextMenu.jsx';
import GenerationDialog from './GenerationDialog.jsx';
import DeleteConfirmDialog from './DeleteConfirmDialog.jsx';
import FamilyDeityPicker from './FamilyDeityPicker.jsx';
import PersonImages from './PersonImages.jsx';
import {
  createRamalakshmiPerson,
  removeRamalakshmiEntity,
  updateRamalakshmiCardMember,
  updateRamalakshmiEntity,
} from '../ramalakshmiFamily.js';
import { translate } from '../language.jsx';

const PARENT_Y = 115;
const ROW_GAP = 250;
const CHILD_GAP = 40;
const SIDE_FAMILY_GAP = 40;
const ROOT_SIDE_GAP = 60;
const STAGE_PADDING = 64;

function getChildren(entity) {
  return [...(entity.children || [])].sort((left, right) => (
    (left.birthOrder ?? Infinity) - (right.birthOrder ?? Infinity)
  ));
}

function getCardWidth(entity) {
  return entity.type === 'couple' || entity.partner ? 300 : 220;
}

function getSubtreeWidth(entity, widths) {
  if (widths.has(entity.id)) return widths.get(entity.id);
  const children = entity.collapsed ? [] : getChildren(entity);
  const childrenWidth = children.reduce(
    (total, child) => total + getSubtreeWidth(child, widths),
    Math.max(0, children.length - 1) * CHILD_GAP,
  );
  const width = Math.max(getCardWidth(entity), childrenWidth);
  widths.set(entity.id, width);
  return width;
}

function getMaxDepth(entity) {
  const children = entity.collapsed ? [] : getChildren(entity);
  return children.length ? 1 + Math.max(...children.map(getMaxDepth)) : 0;
}

function toCard(entity, parentId = null) {
  const isCouple = entity.type === 'couple';
  const people = isCouple
    ? entity.members
    : entity.partner
      ? [entity, entity.partner]
      : [entity];
  return {
    ...entity,
    id: entity.id,
    type: isCouple || entity.partner ? 'partner' : 'single',
    gender: isCouple ? entity.members[0]?.gender || 'unknown' : entity.gender || 'unknown',
    parentId,
    people: people.map(person => ({ ...person, img: person.img || '' })),
    childCount: getChildren(entity).length,
    collapsed: Boolean(entity.collapsed),
    isRoot: false,
  };
}

function flattenCards(entity, parentId = null) {
  return [
    toCard(entity, parentId),
    ...getChildren(entity).flatMap(child => flattenCards(child, entity.id)),
    ...(entity.sideFamilies || []).flatMap(family => flattenCards(family)),
  ];
}

function findEntity(root, id) {
  if (root.id === id) return root;
  for (const child of root.children || []) {
    const match = findEntity(child, id);
    if (match) return match;
  }
  for (const family of root.sideFamilies || []) {
    const match = findEntity(family, id);
    if (match) return match;
  }
  return null;
}

function updateDataRoot(current, update) {
  const { sideFamilies: legacySideFamilies, ...treeRoot } = current.familyTree.root;
  const additionalCouples = current.additionalCouples || legacySideFamilies || [];
  const updatedRoot = update({ ...treeRoot, sideFamilies: additionalCouples });
  const { sideFamilies: updatedAdditionalCouples = additionalCouples, ...savedRoot } = updatedRoot;
  return {
    ...current,
    familyTree: {
      ...current.familyTree,
      root: savedRoot,
    },
    additionalCouples: updatedAdditionalCouples,
  };
}

export default function FamilyView({
  familyData,
  onFamilyDataChange,
  language,
  generations,
  onSaveGeneration,
  onDeitySelect,
  onBack,
  zoomPercent,
}) {
  const text = value => translate(language, value);
  const [focusedNodeId, setFocusedNodeId] = useState('family_002');
  const [editingNodeId, setEditingNodeId] = useState(null);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [generationTargetId, setGenerationTargetId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [personImagesNodeId, setPersonImagesNodeId] = useState(null);
  const [dragPreview, setDragPreview] = useState(null);
  const [boardPan, setBoardPan] = useState({ x: 0, y: 0 });
  const [connectorPaths, setConnectorPaths] = useState([]);
  const [verticalCenterOffset, setVerticalCenterOffset] = useState(0);
  const dragRef = useRef(null);
  const panRef = useRef(null);
  const stageRef = useRef(null);
  const scrollRef = useRef(null);
  const hasCenteredFamilyRef = useRef(false);
  const root = familyData.familyTree.root;
  const additionalCouples = familyData.additionalCouples || root.sideFamilies || [];
  const { sideFamilies: _legacySideFamilies, ...treeRoot } = root;
  const viewportWidth = Math.max(1024, window.innerWidth);

  const displayRoot = dragPreview && findEntity(treeRoot, dragPreview.id)
    ? updateRamalakshmiEntity(treeRoot, dragPreview.id, entity => ({
        ...entity,
        offsetX: dragPreview.offsetX,
        offsetY: dragPreview.offsetY,
      }))
    : treeRoot;
  const displayedAdditionalCouples = additionalCouples.map(family => (
    dragPreview && findEntity(family, dragPreview.id)
      ? updateRamalakshmiEntity(family, dragPreview.id, entity => ({
          ...entity,
          offsetX: dragPreview.offsetX,
          offsetY: dragPreview.offsetY,
        }))
      : family
  ));
  const widths = new Map();
  const treeWidth = getSubtreeWidth(displayRoot, widths);
  const sideWidth = displayedAdditionalCouples.reduce(
    (total, family) => total + getSubtreeWidth(family, widths),
    Math.max(0, displayedAdditionalCouples.length - 1) * SIDE_FAMILY_GAP,
  );
  const contentWidth = Math.max(
    viewportWidth,
    treeWidth + STAGE_PADDING,
    2 * (getCardWidth(displayRoot) / 2 + ROOT_SIDE_GAP + sideWidth + STAGE_PADDING / 2),
    viewportWidth + ROOT_SIDE_GAP + sideWidth,
  );
  const contentHeight = Math.max(
    900,
    PARENT_Y + Math.max(
      getMaxDepth(displayRoot),
      ...displayedAdditionalCouples.map(getMaxDepth),
    ) * ROW_GAP + 240,
  );
  const positionedNodes = [];

  const placeNode = (
    entity,
    centerX,
    depth,
    parentId = null,
    childrenCenterX = centerX,
  ) => {
    const x = centerX + (entity.offsetX || 0);
    const y = PARENT_Y + depth * ROW_GAP + (entity.offsetY || 0) + verticalCenterOffset;
    positionedNodes.push({ entity, parentId, x, y });

    if (entity.collapsed) return;
    const children = getChildren(entity);
    const totalWidth = children.reduce(
      (total, child) => total + getSubtreeWidth(child, widths),
      Math.max(0, children.length - 1) * CHILD_GAP,
    );
    let childLeft = childrenCenterX + (entity.offsetX || 0) - totalWidth / 2;
    for (const child of children) {
      const childWidth = getSubtreeWidth(child, widths);
      placeNode(child, childLeft + childWidth / 2, depth + 1, entity.id);
      childLeft += childWidth + CHILD_GAP;
    }
  };

  const treeCenterX = contentWidth / 2;
  const coupleGroupOffset = (ROOT_SIDE_GAP + sideWidth) / 2;
  const rootCardCenterX = treeCenterX - coupleGroupOffset;
  placeNode(displayRoot, rootCardCenterX, 0, null, treeCenterX);
  let sideLeft = rootCardCenterX + getCardWidth(displayRoot) / 2 + ROOT_SIDE_GAP;
  for (const family of displayedAdditionalCouples) {
    const familyWidth = getSubtreeWidth(family, widths);
    placeNode(family, sideLeft + familyWidth / 2, 0);
    sideLeft += familyWidth + SIDE_FAMILY_GAP;
  }

  const positionsById = new Map(positionedNodes.map(item => [item.entity.id, item]));
  const cards = [
    ...flattenCards(displayRoot),
    ...displayedAdditionalCouples.flatMap(family => flattenCards(family)),
  ];
  const cardById = new Map(cards.map(card => [card.id, card]));
  const sharedCoupleIds = [
    displayRoot.id,
    ...displayedAdditionalCouples
      .filter(family => family.position === `right_of_${displayRoot.id}`)
      .map(family => family.id),
  ];
  const layoutKey = positionedNodes.map(item => (
    `${item.entity.id}:${item.x}:${item.y}:${item.entity.collapsed ? 1 : 0}`
  )).join('|');

  useLayoutEffect(() => {
    if (hasCenteredFamilyRef.current) return undefined;
    const scroll = scrollRef.current;
    const stage = stageRef.current;
    if (!scroll || !stage) return undefined;
    const frame = requestAnimationFrame(() => {
      const stageRect = stage.getBoundingClientRect();
      const cards = [...stage.querySelectorAll('.unit')];
      if (!cards.length) return;
      const rects = cards.map(element => element.getBoundingClientRect());
      const centerX = (
        Math.min(...rects.map(rect => rect.left))
        + Math.max(...rects.map(rect => rect.right))
      ) / 2 - stageRect.left;
      const centerY = (
        Math.min(...rects.map(rect => rect.top))
        + Math.max(...rects.map(rect => rect.bottom))
      ) / 2 - stageRect.top;
      const familyTop = Math.min(...rects.map(rect => rect.top)) - stageRect.top;
      const familyBottom = Math.max(...rects.map(rect => rect.bottom)) - stageRect.top;
      const familyHeight = familyBottom - familyTop;
      scroll.scrollLeft = Math.max(
        0,
        Math.min(scroll.scrollWidth - scroll.clientWidth, centerX - scroll.clientWidth / 2),
      );
      if (familyHeight <= scroll.clientHeight) {
        const offset = Math.max(
          0,
          scroll.scrollTop + (scroll.clientHeight - familyHeight) / 2 - familyTop,
        );
        if (offset > 0.5) setVerticalCenterOffset(offset);
      } else {
        scroll.scrollTop = Math.max(
          0,
          Math.min(scroll.scrollHeight - scroll.clientHeight, centerY - scroll.clientHeight / 2),
        );
      }
      hasCenteredFamilyRef.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [contentHeight, contentWidth, layoutKey]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    let frame = 0;
    const measureConnectors = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const stageRect = stage.getBoundingClientRect();
        const elements = new Map(
          [...stage.querySelectorAll('.unit')].map(element => [element.dataset.id, element]),
        );
        const nextPaths = [];
        const sharedParents = sharedCoupleIds
          .map(id => positionedNodes.find(item => item.entity.id === id))
          .filter(Boolean)
          .map(parent => ({
            ...parent,
            element: elements.get(parent.entity.id),
          }))
          .filter(parent => parent.element);
        const sharedParentIds = new Set(sharedParents.map(parent => parent.entity.id));
        if (sharedParents.length > 1) {
          const parentRects = sharedParents.map(parent => parent.element.getBoundingClientRect());
          const parentXs = parentRects.map(rect => rect.left + rect.width / 2 - stageRect.left);
          const parentBottoms = parentRects.map(rect => rect.bottom - stageRect.top);
          const familyChildren = sharedParents.flatMap(parent => {
            if (parent.entity.collapsed) return [];
            return getChildren(parent.entity)
              .map(child => ({
                element: elements.get(child.id),
              }))
              .filter(child => child.element);
          });
          const childRects = familyChildren.map(child => child.element.getBoundingClientRect());
          const childTops = childRects.map(rect => rect.top - stageRect.top);
          const childXs = childRects.map(rect => rect.left + rect.width / 2 - stageRect.left);
          const branchY = childTops.length
            ? (Math.max(...parentBottoms) + Math.min(...childTops)) / 2
            : Math.max(...parentBottoms) + 36;
          const branchXs = [...parentXs, ...childXs];
          const sharedParts = sharedParents.map((parent, index) => (
            `M ${parentXs[index]} ${parentBottoms[index]} V ${branchY}`
          ));
          sharedParts.push(
            `M ${Math.min(...branchXs)} ${branchY} H ${Math.max(...branchXs)}`,
          );
          familyChildren.forEach((child, index) => {
            sharedParts.push(`M ${childXs[index]} ${branchY} V ${childTops[index]}`);
          });
          nextPaths.push({
            id: `shared-${sharedParents[0].entity.id}`,
            path: sharedParts.join(' '),
          });
        }
        for (const parent of positionedNodes) {
          if (sharedParentIds.has(parent.entity.id)) continue;
          if (parent.entity.collapsed) continue;
          const parentElement = elements.get(parent.entity.id);
          if (!parentElement) continue;
          const children = getChildren(parent.entity)
            .map(child => ({
              entity: child,
              element: elements.get(child.id),
            }))
            .filter(child => child.element);
          if (!children.length) continue;
          const parentRect = parentElement.getBoundingClientRect();
          const childRects = children.map(child => child.element.getBoundingClientRect());
          const parentX = parentRect.left + parentRect.width / 2 - stageRect.left;
          const parentBottom = parentRect.bottom - stageRect.top;
          const childTops = childRects.map(rect => rect.top - stageRect.top);
          const childXs = childRects.map(rect => rect.left + rect.width / 2 - stageRect.left);
          const branchY = (parentBottom + Math.min(...childTops)) / 2;
          const pathParts = [`M ${parentX} ${parentBottom} V ${branchY}`];
          if (children.length > 1) {
            pathParts.push(`M ${Math.min(...childXs)} ${branchY} H ${Math.max(...childXs)}`);
          }
          children.forEach((_child, index) => {
            pathParts.push(`M ${childXs[index]} ${branchY} V ${childTops[index]}`);
          });
          nextPaths.push({ id: parent.entity.id, path: pathParts.join(' ') });
        }
        setConnectorPaths(current => (
          current.length === nextPaths.length
          && current.every((item, index) => (
            item.id === nextPaths[index].id && item.path === nextPaths[index].path
          ))
            ? current
            : nextPaths
        ));
      });
    };
    const observer = new ResizeObserver(measureConnectors);
    observer.observe(stage);
    stage.querySelectorAll('.unit').forEach(element => observer.observe(element));
    measureConnectors();
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [contentHeight, contentWidth, layoutKey, sharedCoupleIds.join('|')]);

  const updateFamilyData = callback => {
    onFamilyDataChange(current => updateDataRoot(current, callback));
  };

  const handleUpdatePerson = (id, index, person) => {
    updateFamilyData(currentRoot => (
      updateRamalakshmiCardMember(currentRoot, id, index, person)
    ));
  };

  const handleAddChild = parentId => {
    const child = createRamalakshmiPerson();
    updateFamilyData(currentRoot => updateRamalakshmiEntity(
      currentRoot,
      parentId,
      parent => ({ ...parent, children: [...getChildren(parent), child] }),
    ));
    setFocusedNodeId(child.id);
  };

  const handleAddPartner = personId => {
    const partner = createRamalakshmiPerson('Partner');
    updateFamilyData(currentRoot => updateRamalakshmiEntity(
      currentRoot,
      personId,
      person => {
        if (person.type === 'couple' || person.partner) return person;
        const gender = person.gender === 'male'
          ? 'female'
          : person.gender === 'female' ? 'male' : 'unknown';
        return { ...person, partner: { ...partner, gender } };
      },
    ));
  };

  const handleToggleBranch = id => {
    updateFamilyData(currentRoot => updateRamalakshmiEntity(
      currentRoot,
      id,
      entity => ({ ...entity, collapsed: !entity.collapsed }),
    ));
  };

  const handleDelete = id => {
    if (id !== root.id) setDeleteTargetId(id);
  };

  const confirmDelete = () => {
    if (!deleteTargetId) return;
    if (deleteTargetId === root.id) {
      updateFamilyData(currentRoot => ({
        ...currentRoot,
        members: currentRoot.members.map(member => ({
          ...member,
          name: 'Add Name',
          img: '',
        })),
        children: [],
        collapsed: false,
        offsetX: 0,
        offsetY: 0,
      }));
      setFocusedNodeId(root.id);
    } else {
      updateFamilyData(currentRoot => removeRamalakshmiEntity(currentRoot, deleteTargetId));
      if (focusedNodeId === deleteTargetId) setFocusedNodeId(null);
    }
    setDeleteTargetId(null);
  };

  const getDragOffset = (event, drag) => {
    return {
      offsetX: drag.offsetX + (event.clientX - drag.clientX) * 100 / zoomPercent,
      offsetY: drag.offsetY + (event.clientY - drag.clientY) * 100 / zoomPercent,
    };
  };

  const handleDragStart = (id, event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const entity = findEntity(treeRoot, id)
      || displayedAdditionalCouples.map(family => findEntity(family, id)).find(Boolean);
    if (!entity || !positionsById.has(id)) return;
    event.preventDefault();
    dragRef.current = {
      id,
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      offsetX: entity.offsetX || 0,
      offsetY: entity.offsetY || 0,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  useEffect(() => {
    const handlePointerMove = event => {
      const pan = panRef.current;
      if (pan && event.pointerId === pan.pointerId) {
        setBoardPan({
          x: pan.startPanX + event.clientX - pan.clientX,
          y: pan.startPanY + event.clientY - pan.clientY,
        });
        return;
      }
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      setDragPreview({ id: drag.id, ...getDragOffset(event, drag) });
    };
    const finishDrag = (event, commit) => {
      const pan = panRef.current;
      if (pan && event.pointerId === pan.pointerId) {
        panRef.current = null;
        document.body.classList.remove('panning');
        return;
      }
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const offset = getDragOffset(event, drag);
      dragRef.current = null;
      setDragPreview(null);
      if (commit) {
        onFamilyDataChange(current => updateDataRoot(
          current,
          currentRoot => updateRamalakshmiEntity(currentRoot, drag.id, entity => ({
            ...entity,
            ...offset,
          })),
        ));
      }
    };
    const handlePointerUp = event => finishDrag(event, true);
    const handlePointerCancel = event => finishDrag(event, false);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      document.body.classList.remove('panning');
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [onFamilyDataChange]);

  const handleContextMenu = (id, event) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ id, x: event.clientX, y: event.clientY });
  };

  const handleBoardPointerDown = event => {
    if (
      !event.isPrimary
      || event.button !== 0
      || event.target.closest('.unit')
      || event.target.closest('button')
    ) return;
    event.preventDefault();
    panRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      startPanX: boardPan.x,
      startPanY: boardPan.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    document.body.classList.add('panning');
  };

  const handleSetBirthOrder = (id, birthOrder) => {
    const target = cardById.get(id);
    if (!target) return 'This family member is no longer available.';
    if (birthOrder !== null && cards.some(card => (
      card.id !== id
      && card.parentId === target.parentId
      && card.birthOrder === birthOrder
    ))) {
      return 'A sibling already has that birth order.';
    }
    updateFamilyData(currentRoot => updateRamalakshmiEntity(
      currentRoot,
      id,
      entity => ({ ...entity, birthOrder }),
    ));
    return null;
  };

  const handleSetTamilNames = (id, names) => {
    names.forEach((name, index) => {
      const card = cardById.get(id);
      if (!card?.people[index]) return;
      handleUpdatePerson(id, index, { ...card.people[index], nameTa: name.trim() });
    });
  };

  const handleSetGeneration = (generation, isNew, selectedIds) => {
    onSaveGeneration(generation, isNew);
    updateFamilyData(currentRoot => selectedIds.reduce(
      (nextRoot, id) => updateRamalakshmiEntity(
        nextRoot,
        id,
        entity => ({ ...entity, generationId: generation.id }),
      ),
      currentRoot,
    ));
    setGenerationTargetId(null);
  };

  const currentContextCard = contextMenu ? cardById.get(contextMenu.id) : null;
  const generationTarget = generationTargetId ? cardById.get(generationTargetId) : null;

  const cardHandlers = {
    onUpdatePerson: handleUpdatePerson,
    onUpdateGender: (id, gender) => {
      const card = cardById.get(id);
      if (card?.people[0]) {
        handleUpdatePerson(id, 0, { ...card.people[0], gender });
      }
    },
    onDelete: handleDelete,
    onAddPartner: handleAddPartner,
    onAddChild: handleAddChild,
    onToggleBranch: handleToggleBranch,
    onDragStart: handleDragStart,
    onContextMenu: handleContextMenu,
    onFocusNode: id => setFocusedNodeId(current => current === id ? null : id),
    editingNodeId,
    onEditDone: () => setEditingNodeId(null),
    focusedNodeId,
  };

  const renderCard = ({ entity, parentId, x, y }) => {
    const card = toCard(entity, parentId);
    const generation = card.generationId
      ? generations.find(item => item.id === card.generationId)
      : null;
    card.genLabel = generation
      ? `${language === 'ta' ? 'தலைமுறை' : 'Generation'} ${generation.number}`
      : null;
    card.genColor = generation?.color || null;
    card.isFocused = focusedNodeId === card.id;
    const background = card.color || (
      generation?.color
        ? `color-mix(in srgb, ${generation.color} 15%, var(--card))`
        : undefined
    );
    const style = {
      left: x,
      top: y,
      ...(background && { background }),
    };
    const props = { node: card, style, language, ...cardHandlers };
    return card.type === 'partner'
      ? <PartnerCard key={card.id} {...props} />
      : <SingleCard key={card.id} {...props} />;
  };

  const contextTarget = currentContextCard || null;
  const personImagesCard = personImagesNodeId ? cardById.get(personImagesNodeId) : null;

  if (personImagesCard) {
    return (
      <PersonImages
        node={personImagesCard}
        language={language}
        onBack={() => setPersonImagesNodeId(null)}
        onUpdatePerson={(index, person) => handleUpdatePerson(personImagesNodeId, index, person)}
      />
    );
  }

  return (
    <section className="family-view" aria-label={text('Ramalakshmi Family')}>
      <header className="family-view-banner">
        <strong>{text('Ramalakshmi Family')}</strong>
        <div className="family-view-banner-actions">
          <FamilyDeityPicker
            extraDeities={['பத்திரகாளி அம்மன்']}
            onSelect={onDeitySelect}
            language={language}
          />
          <button type="button" className="family-view-back" onClick={onBack}>
            ← {text('Back to Tree')}
          </button>
        </div>
      </header>
      <div
        ref={scrollRef}
        className="family-view-scroll"
        style={{ backgroundPosition: `${boardPan.x}px ${boardPan.y}px` }}
        onPointerDown={handleBoardPointerDown}
      >
        <div
          ref={stageRef}
          className="family-view-stage"
          style={{
            width: contentWidth,
            height: contentHeight,
            transform: `translate(${boardPan.x}px, ${boardPan.y}px) scale(${zoomPercent / 100})`,
            transformOrigin: 'center top',
          }}
        >
          <svg className="family-view-connectors" width={contentWidth} height={contentHeight} aria-hidden="true">
            {connectorPaths.map(item => <path key={item.id} d={item.path} />)}
          </svg>
          {positionedNodes.map(renderCard)}
        </div>
      </div>
      {contextTarget && contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          node={contextTarget}
          groups={[]}
          onClose={() => setContextMenu(null)}
          onDelete={handleDelete}
          onEdit={id => setEditingNodeId(id)}
          onSetTamilNames={handleSetTamilNames}
          onSetColor={(id, color) => updateFamilyData(currentRoot => (
            updateRamalakshmiEntity(currentRoot, id, entity => ({ ...entity, color }))
          ))}
          onSetDescription={(id, description) => updateFamilyData(currentRoot => (
            updateRamalakshmiEntity(currentRoot, id, entity => ({ ...entity, description }))
          ))}
          onSetGroup={(id, group) => updateFamilyData(currentRoot => (
            updateRamalakshmiEntity(currentRoot, id, entity => ({ ...entity, group }))
          ))}
          onSetGeneration={setGenerationTargetId}
          onSetBirthOrder={handleSetBirthOrder}
          onOpenPersonImages={setPersonImagesNodeId}
        />
      )}
      {deleteTargetId && (
        <DeleteConfirmDialog
          title="Delete family member?"
          description="This also deletes this family member's descendants."
          confirmationPhrase="DELETE NODE"
          onClose={() => setDeleteTargetId(null)}
          onConfirm={confirmDelete}
        />
      )}
      {generationTarget && (
        <GenerationDialog
          node={generationTarget}
          generations={generations}
          allNodes={cards}
          language={language}
          onClose={() => setGenerationTargetId(null)}
          onSave={handleSetGeneration}
        />
      )}
    </section>
  );
}
