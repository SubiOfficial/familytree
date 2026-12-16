import { useState, useRef, useEffect, useMemo } from 'react';
import { IconSprite } from './components/Icons.jsx';
import SingleCard from './components/SingleCard.jsx';
import PartnerCard from './components/PartnerCard.jsx';
import ContextMenu from './components/ContextMenu.jsx';
import GenerationDialog from './components/GenerationDialog.jsx';
import { formatGen } from './components/GenerationDialog.jsx';
import Header from './components/Header.jsx';
import TableView from './components/TableView.jsx';
import DeleteConfirmDialog from './components/DeleteConfirmDialog.jsx';
import FamilyDeityGallery from './components/FamilyDeityGallery.jsx';
import PersonImages from './components/PersonImages.jsx';
import FamilyView from './components/FamilyView.jsx';
import { initialNodes } from './data.js';
import {
  isValidRamalakshmiFamily,
  normalizeRamalakshmiFamily,
  ramalakshmiFamily,
} from './ramalakshmiFamily.js';
import { getDescendantIds, reorderSiblingNodesByBirthOrder } from './treeLayout.js';
import { getPersonName } from './personName.js';
import { LanguageProvider, translate } from './language.jsx';

let nextId = 100;

function loadNodes() {
  try {
    const saved = localStorage.getItem('familytree-nodes');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length) {
        nextId = Math.max(...parsed.map(n => n.id)) + 1;
        return parsed;
      }
    }
  } catch {}
  return initialNodes;
}

function loadLanguage() {
  try {
    return localStorage.getItem('familytree-language') === 'ta' ? 'ta' : 'en';
  } catch {
    return 'en';
  }
}

function loadGenerations() {
  try {
    const saved = localStorage.getItem('familytree-generations');
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
}

function loadTheme() {
  try {
    return localStorage.getItem('familytree-theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function loadRamalakshmiFamily() {
  try {
    const saved = localStorage.getItem('familytree-ramalakshmi-family');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (isValidRamalakshmiFamily(parsed)) return normalizeRamalakshmiFamily(parsed);
    }
  } catch {}
  return JSON.parse(JSON.stringify(ramalakshmiFamily));
}

async function saveToServer(nodes, generations, ramalakshmiFamilyData) {
  const response = await fetch('/api/nodes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nodes, generations, ramalakshmiFamily: ramalakshmiFamilyData }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || `Save failed (${response.status}).`);
  }
}

const CARD_W = 240;
const CARD_H = 220;
const MAX_HISTORY_STEPS = 100;
const VIEW_FAMILY_NODE_ID = 25;

function resolveOverlaps(nodes, movedId) {
  const moved = nodes.find(n => n.id === movedId);
  if (!moved) return nodes;
  let result = [...nodes];
  for (let i = 0; i < result.length; i++) {
    const other = result[i];
    if (other.id === movedId) continue;
    if (Math.abs(moved.x - other.x) < CARD_W && Math.abs(moved.y - other.y) < CARD_H) {
      const dx = moved.x - other.x || 1;
      const dy = moved.y - other.y || 1;
      const overlapX = CARD_W - Math.abs(dx);
      const overlapY = CARD_H - Math.abs(dy);
      if (overlapX < overlapY) {
        result[i] = { ...other, x: other.x - Math.sign(dx) * overlapX };
      } else {
        result[i] = { ...other, y: other.y - Math.sign(dy) * overlapY };
      }
    }
  }
  return result;
}

export default function App() {
  const [nodes, setNodes] = useState(loadNodes);
  const [generations, setGenerations] = useState(loadGenerations);
  const [ramalakshmiFamilyData, setRamalakshmiFamilyData] = useState(loadRamalakshmiFamily);
  const [genDialogNodeId, setGenDialogNodeId] = useState(null);
  const [viewMode, setViewMode] = useState('canvas');
  const [familyDeityPage, setFamilyDeityPage] = useState('');
  const [personImagesNodeId, setPersonImagesNodeId] = useState(null);
  const [theme, setTheme] = useState(loadTheme);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [familyViewZoomPercent, setFamilyViewZoomPercent] = useState(100);
  const [searchHighlight, setSearchHighlight] = useState(null);
  const [language, setLanguage] = useState(loadLanguage);
  const [activeGen, setActiveGen] = useState(null);
  const [storageError, setStorageError] = useState('');
  const [hasLoadedNodeData, setHasLoadedNodeData] = useState(false);
  const readyToSave = useRef(false);
  const historyRef = useRef({ undo: [], redo: [] });
  const dragRef = useRef(null);
  const panRef = useRef(null);
  const zoomRef = useRef(zoomPercent);
  const zoomRestoreRef = useRef(null);
  zoomRef.current = zoomPercent;
  const currentStateRef = useRef({ nodes, generations });
  currentStateRef.current = { nodes, generations };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('familytree-theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('familytree-language', language);
    } catch {}
  }, [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = translate(language, 'Family Tree');
  }, [language]);

  const recordHistory = (snapshot = currentStateRef.current) => {
    const history = historyRef.current;
    const lastSnapshot = history.undo[history.undo.length - 1];
    if (lastSnapshot?.nodes === snapshot.nodes && lastSnapshot?.generations === snapshot.generations) return;
    history.undo.push(snapshot);
    if (history.undo.length > MAX_HISTORY_STEPS) history.undo.shift();
    history.redo = [];
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.target?.isContentEditable || event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;

      const key = event.key.toLowerCase();
      const history = historyRef.current;
      const isUndo = key === 'z' && !event.shiftKey;
      const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
      if (isUndo && history.undo.length > 0) {
        event.preventDefault();
        const previous = history.undo.pop();
        history.redo.push(currentStateRef.current);
        if (history.redo.length > MAX_HISTORY_STEPS) history.redo.shift();
        setNodes(previous.nodes);
        setGenerations(previous.generations);
      } else if (isRedo && history.redo.length > 0) {
        event.preventDefault();
        const next = history.redo.pop();
        history.undo.push(currentStateRef.current);
        if (history.undo.length > MAX_HISTORY_STEPS) history.undo.shift();
        setNodes(next.nodes);
        setGenerations(next.generations);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    fetch('/api/nodes')
      .then(async response => {
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          throw new Error(result?.error || `Load failed (${response.status}).`);
        }
        return response.json();
      })
      .then(data => {
        if (data && data.nodes && Array.isArray(data.nodes) && data.nodes.length) {
          nextId = Math.max(...data.nodes.map(n => n.id)) + 1;
          setNodes(data.nodes);
          try { localStorage.setItem('familytree-nodes', JSON.stringify(data.nodes)); } catch {}
          if (Array.isArray(data.generations)) {
            setGenerations(data.generations);
            try { localStorage.setItem('familytree-generations', JSON.stringify(data.generations)); } catch {}
          }
        } else if (Array.isArray(data) && data.length) {
          nextId = Math.max(...data.map(n => n.id)) + 1;
          setNodes(data);
          try { localStorage.setItem('familytree-nodes', JSON.stringify(data)); } catch {}
        }
        if (isValidRamalakshmiFamily(data?.ramalakshmiFamily)) {
          const normalizedFamily = normalizeRamalakshmiFamily(data.ramalakshmiFamily);
          setRamalakshmiFamilyData(normalizedFamily);
          try {
            localStorage.setItem('familytree-ramalakshmi-family', JSON.stringify(normalizedFamily));
          } catch {}
        }
        readyToSave.current = true;
        setHasLoadedNodeData(true);
      })
      .catch(error => {
        console.error('Failed to load family-tree data:', error);
        setStorageError(`${error.message} Changes are only stored in this browser until cloud storage is available.`);
        setHasLoadedNodeData(true);
      });
  }, []);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [locatorEnabled, setLocatorEnabled] = useState(true);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const canvasRef = useRef(null);
  const hasAutoCenteredRef = useRef(false);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [familyViewNodeId, setFamilyViewNodeId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [editingNodeId, setEditingNodeId] = useState(null);
  const [focusedNodeId, setFocusedNodeId] = useState(null);
  const [nearOverlapEdges, setNearOverlapEdges] = useState({});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      setCanvasSize({ width, height });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [viewMode, familyDeityPage]);

  useEffect(() => {
    if (
      hasAutoCenteredRef.current ||
      !hasLoadedNodeData ||
      viewMode !== 'canvas' ||
      familyDeityPage ||
      !canvasSize.width ||
      !canvasSize.height
    ) return;

    const canvas = canvasRef.current;
    const root = nodes.find(node => node.isRoot) || nodes.find(node => !node.parentId);
    if (!canvas || !root) return;

    const familyNodeIds = [root.id, ...nodes.filter(node => node.parentId === root.id).map(node => node.id)];
    const cards = familyNodeIds
      .map(id => canvas.querySelector(`.unit[data-id="${id}"]`))
      .filter(Boolean);
    if (!cards.length) return;

    const cardRects = cards.map(card => card.getBoundingClientRect());
    const left = Math.min(...cardRects.map(rect => rect.left));
    const right = Math.max(...cardRects.map(rect => rect.right));
    const top = Math.min(...cardRects.map(rect => rect.top));
    const bottom = Math.max(...cardRects.map(rect => rect.bottom));
    const canvasRect = canvas.getBoundingClientRect();
    const offsetX = canvasRect.left + canvasRect.width / 2 - (left + right) / 2;
    const offsetY = canvasRect.top + canvasRect.height / 2 - (top + bottom) / 2;

    hasAutoCenteredRef.current = true;
    setPan(currentPan => ({
      x: currentPan.x + offsetX,
      y: currentPan.y + offsetY,
    }));
  }, [canvasSize, familyDeityPage, hasLoadedNodeData, nodes, viewMode]);

  useEffect(() => {
    try { localStorage.setItem('familytree-nodes', JSON.stringify(nodes)); } catch {}
    try { localStorage.setItem('familytree-generations', JSON.stringify(generations)); } catch {}
    try { localStorage.setItem('familytree-ramalakshmi-family', JSON.stringify(ramalakshmiFamilyData)); } catch {}
    if (!readyToSave.current) return;
    const timeout = setTimeout(() => {
      saveToServer(nodes, generations, ramalakshmiFamilyData)
        .then(() => setStorageError(''))
        .catch(error => {
          console.error('Failed to save family-tree data:', error);
          setStorageError(`${error.message} Changes are only stored in this browser until cloud storage is available.`);
        });
    }, 300);
    return () => clearTimeout(timeout);
  }, [nodes, generations, ramalakshmiFamilyData]);

  const update = (id, fn) => {
    if (!nodes.some(node => node.id === id)) return;
    recordHistory();
    setNodes(ns => ns.map(n => (n.id === id ? fn(n) : n)));
  };

  const groups = useMemo(() => [...new Set(nodes.map(n => n.group).filter(Boolean))], [nodes]);

  const handleDragStart = (id, e) => {
    if (!e.isPrimary || panRef.current || dragRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    setNodes(ns => {
      const node = ns.find(n => n.id === id);
      if (!node) return ns;
      const descIds = getDescendantIds(id, ns);
      const allIds = [id, ...descIds];
      const positions = {};
      for (const n of ns) {
        if (allIds.includes(n.id)) positions[n.id] = { x: n.x, y: n.y };
      }
      dragRef.current = {
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        positions,
        before: currentStateRef.current,
        moved: false,
        pointerId: e.pointerId,
      };
      return ns;
    });
  };

  const handleCanvasPointerDown = (e) => {
    if (!e.isPrimary || panRef.current || dragRef.current) return;
    if (e.target.closest('.unit') || e.target.closest('.ctx-menu')) return;
    setFocusedNodeId(null);
    panRef.current = {
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      pointerId: e.pointerId,
    };
    e.preventDefault();
  };

  const handleContextMenu = (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({ id, x: e.clientX, y: e.clientY });
  };

  const handleViewFamily = id => {
    if (nodes.some(node => node.id === id)) setFamilyViewNodeId(id);
  };

  const handleSearchSelect = id => {
    const target = nodes.find(node => node.id === id);
    if (!target) return;

    const ancestors = new Set();
    let parentId = target.parentId;
    while (parentId) {
      ancestors.add(parentId);
      parentId = nodes.find(node => node.id === parentId)?.parentId;
    }

    if (nodes.some(node => ancestors.has(node.id) && node.collapsed)) {
      recordHistory();
      setNodes(currentNodes => currentNodes.map(node => (
        ancestors.has(node.id) ? { ...node, collapsed: false } : node
      )));
    }
    setActiveGen(null);
    setViewMode('canvas');
    setFamilyDeityPage('');
    setFamilyViewNodeId(null);
    setFocusedNodeId(id);
    setSearchHighlight(current => ({
      id,
      animation: current?.animation === 'a' ? 'b' : 'a',
    }));
    requestAnimationFrame(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { width, height } = canvas.getBoundingClientRect();
      setPan({
        x: width / 2 - target.x * zoomPercent / 100,
        y: height / 2 - target.y * zoomPercent / 100,
      });
    });
  };

  const handleSearchShineComplete = (id, animation) => {
    setSearchHighlight(current => (
      current?.id === id && current.animation === animation ? null : current
    ));
  };

  const handleSaveFamilyGeneration = (generation, isNew) => {
    recordHistory();
    setGenerations(current => (
      isNew
        ? [...current, generation]
        : current.map(item => item.id === generation.id ? generation : item)
    ));
  };

  const handleZoomChange = (nextZoom) => {
    const safeZoom = Math.min(200, Math.max(0, nextZoom));
    if (safeZoom === zoomPercent) return;

    const canvas = canvasRef.current;
    if (canvas) {
      const { width, height } = canvas.getBoundingClientRect();
      const centerX = width / 2;
      const centerY = height / 2;
      if (zoomPercent > 0) {
        if (safeZoom === 0) {
          zoomRestoreRef.current = { zoomPercent, pan };
        }
        const ratio = safeZoom / zoomPercent;
        setPan(currentPan => ({
          x: centerX - (centerX - currentPan.x) * ratio,
          y: centerY - (centerY - currentPan.y) * ratio,
        }));
      } else if (safeZoom > 0) {
        const previousZoom = zoomRestoreRef.current;
        if (previousZoom) {
          const ratio = safeZoom / previousZoom.zoomPercent;
          setPan({
            x: centerX - (centerX - previousZoom.pan.x) * ratio,
            y: centerY - (centerY - previousZoom.pan.y) * ratio,
          });
        } else {
          const root = nodes.find(node => node.isRoot) || nodes.find(node => !node.parentId);
          setPan({
            x: centerX - (root?.x || 0) * safeZoom / 100,
            y: centerY - (root?.y || 0) * safeZoom / 100,
          });
        }
      }
    }

    setZoomPercent(safeZoom);
  };

  const handleSetBirthOrder = (id, birthOrder) => {
    const target = nodes.find(node => node.id === id);
    if (!target) return 'This node is no longer available.';
    if (target.birthOrder === birthOrder) return null;
    if (birthOrder !== null && nodes.some(node =>
      node.id !== id && node.parentId === target.parentId && node.birthOrder === birthOrder
    )) {
      return 'A sibling already has that birth order.';
    }

    recordHistory();
    setNodes(currentNodes => {
      const currentTarget = currentNodes.find(node => node.id === id);
      if (!currentTarget) return currentNodes;
      const updatedNodes = currentNodes.map(node =>
        node.id === id ? { ...node, birthOrder } : node
      );
      return reorderSiblingNodesByBirthOrder(updatedNodes, currentTarget.parentId);
    });
    return null;
  };

  useEffect(() => {
    const onMove = (e) => {
      if (panRef.current) {
        const dx = e.clientX - panRef.current.startMouseX;
        const dy = e.clientY - panRef.current.startMouseY;
        setPan({
          x: panRef.current.startPanX + dx,
          y: panRef.current.startPanY + dy,
        });
        document.body.classList.add('panning');
        return;
      }
      if (dragRef.current) {
        const { startMouseX, startMouseY, positions } = dragRef.current;
        const dragScale = Math.max(zoomRef.current / 100, 0.01);
        const dx = (e.clientX - startMouseX) / dragScale;
        const dy = (e.clientY - startMouseY) / dragScale;
        if (dx !== 0 || dy !== 0) dragRef.current.moved = true;
        setNodes(ns => {
          const updated = ns.map(n =>
            positions[n.id]
              ? { ...n, x: positions[n.id].x + dx, y: positions[n.id].y + dy }
              : n
          );
          const draggedIds = Object.keys(positions).map(Number);
          const edges = {};
          const NEAR = 10;
          const addEdge = (id, side) => {
            if (!edges[id]) edges[id] = new Set();
            edges[id].add(side);
          };
          for (const did of draggedIds) {
            const d = updated.find(n => n.id === did);
            if (!d) continue;
            for (const o of updated) {
              if (draggedIds.includes(o.id)) continue;
              const dx = d.x - o.x;
              const dy = d.y - o.y;
              const gapX = Math.abs(dx) - CARD_W;
              const gapY = Math.abs(dy) - CARD_H;
              if (gapX < NEAR && gapY < 0) {
                if (dx > 0) { addEdge(did, 'left'); addEdge(o.id, 'right'); }
                else { addEdge(did, 'right'); addEdge(o.id, 'left'); }
              }
              if (gapY < NEAR && gapX < 0) {
                if (dy > 0) { addEdge(did, 'top'); addEdge(o.id, 'bottom'); }
                else { addEdge(did, 'bottom'); addEdge(o.id, 'top'); }
              }
            }
          }
          const edgeObj = {};
          for (const [id, sides] of Object.entries(edges)) {
            edgeObj[id] = [...sides];
          }
          setNearOverlapEdges(edgeObj);
          return updated;
        });
      }
    };
    const onUp = () => {
      if (dragRef.current) {
        const drag = dragRef.current;
        const draggedIds = Object.keys(drag.positions).map(Number);
        if (drag.moved) recordHistory(drag.before);
        setNodes(ns => {
          let result = ns;
          for (const id of draggedIds) {
            result = resolveOverlaps(result, id);
          }
          return result;
        });
      }
      dragRef.current = null;
      panRef.current = null;
      setNearOverlapEdges({});
      document.body.classList.remove('panning');
    };
    const onPointerMove = (e) => {
      const activePointerId = panRef.current?.pointerId ?? dragRef.current?.pointerId;
      if (activePointerId !== undefined && e.pointerId === activePointerId) onMove(e);
    };
    const onPointerUp = (e) => {
      const activePointerId = panRef.current?.pointerId ?? dragRef.current?.pointerId;
      if (activePointerId === undefined || e.pointerId !== activePointerId) return;
      onUp();
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const confirmDeleteNode = () => {
    if (pendingDeleteId === null) return;
    if (!nodes.some(node => node.id === pendingDeleteId)) {
      setPendingDeleteId(null);
      return;
    }

    recordHistory();
    setNodes(ns => {
      const toRemove = new Set([pendingDeleteId, ...getDescendantIds(pendingDeleteId, ns)]);
      return ns.filter(node => !toRemove.has(node.id));
    });
    setPendingDeleteId(null);
  };

  const handlers = {
    onUpdatePerson: (id, idx, person) =>
      update(id, n => ({ ...n, people: n.people.map((p, i) => (i === idx ? person : p)) })),
    onUpdateGender: (id, gender) =>
      update(id, n => ({ ...n, gender })),
    onDelete: (id) => {
      if (!nodes.some(node => node.id === id)) return;
      setPendingDeleteId(id);
    },
    onAddChild: (parentId) => {
      if (!nodes.some(node => node.id === parentId)) return;
      recordHistory();
      setNodes(ns => {
        const parent = ns.find(n => n.id === parentId);
        if (!parent) return ns;
        const siblings = ns.filter(n => n.parentId === parentId);
        const count = siblings.length;
        const spacing = 260;
        let offsetX;
        if (count === 0) offsetX = 0;
        else if (count % 2 === 1) offsetX = Math.ceil(count / 2) * spacing;
        else offsetX = -(count / 2) * spacing;
        const newId = nextId++;
        const newNodes = [
          ...ns,
          {
            id: newId,
            type: 'single',
            gender: 'unknown',
            isRoot: false,
            parentId,
            collapsed: false,
            x: parent.x + offsetX,
            y: parent.y + 250,
            people: [{ name: 'Child', img: '' }],
            color: '',
            description: '',
            group: '',
          },
        ];
        return reorderSiblingNodesByBirthOrder(resolveOverlaps(newNodes, newId), parentId);
      });
    },
    onAddPartner: (id) =>
      update(id, n => ({
        ...n,
        type: 'partner',
        collapsed: false,
        people: [...n.people, { name: 'Partner', img: '' }],
      })),
    onToggleBranch: (id) => update(id, n => ({ ...n, collapsed: !n.collapsed })),
    onDragStart: handleDragStart,
    onContextMenu: handleContextMenu,
    editingNodeId,
    onEditDone: () => setEditingNodeId(null),
    focusedNodeId,
    language,
    onFocusNode: (id) => setFocusedNodeId(prev => prev === id ? null : id),
    onSearchShineComplete: handleSearchShineComplete,
  };

  const isHidden = (nodeId) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.parentId) return false;
    const parent = nodes.find(n => n.id === node.parentId);
    if (!parent) return false;
    if (parent.collapsed) return true;
    return isHidden(parent.id);
  };

  const unhiddenNodes = nodes.filter(n => !isHidden(n.id));
  const visibleNodes = activeGen
    ? unhiddenNodes.filter(n => {
        const gen = n.generationId ? generations.find(g => g.id === n.generationId) : null;
        return gen && gen.number === activeGen;
      })
    : unhiddenNodes;
  const tableNodes = activeGen ? visibleNodes : nodes;

  const lines = [];
  for (const node of visibleNodes) {
    if (node.parentId) {
      const parent = nodes.find(n => n.id === node.parentId);
      if (parent) lines.push({ from: parent, to: node });
    }
  }

  const ctxNode = ctxMenu ? nodes.find(n => n.id === ctxMenu.id) : null;
  const familyViewNode = familyViewNodeId === null
    ? null
    : nodes.find(node => node.id === familyViewNodeId) || null;

  const treeName = getPersonName(nodes.find(n => n.isRoot)?.people[0], language)
    || translate(language, 'Family Tree');
  let nearestOffscreenIndicator = null;
  let nearestOffscreenDistance = Infinity;
  if (canvasSize.width > 0 && canvasSize.height > 0) {
    const centerX = canvasSize.width / 2;
    const centerY = canvasSize.height / 2;
    const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];

    for (const node of visibleNodes) {
      const x = node.x * zoomPercent / 100 + pan.x;
      const y = node.y * zoomPercent / 100 + pan.y;
      if (x >= 0 && x <= canvasSize.width && y >= 0 && y <= canvasSize.height) continue;

      const outsideX = x < 0 ? -x : x > canvasSize.width ? x - canvasSize.width : 0;
      const outsideY = y < 0 ? -y : y > canvasSize.height ? y - canvasSize.height : 0;
      const distance = outsideX ** 2 + outsideY ** 2;
      if (distance >= nearestOffscreenDistance) continue;
      nearestOffscreenDistance = distance;

      const dx = x - centerX;
      const dy = y - centerY;
      const scale = Math.min(
        dx === 0 ? Infinity : (centerX - 16) / Math.abs(dx),
        dy === 0 ? Infinity : (centerY - 16) / Math.abs(dy),
      );
      const edgeX = centerX + dx * scale;
      const edgeY = centerY + dy * scale;
      const marginX = Math.min(84, centerX);
      const marginY = Math.min(36, centerY);
      const direction = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
      const name = node.people.map(person => getPersonName(person, language))
        .join(language === 'ta' ? ' மற்றும் ' : ' & ');

      nearestOffscreenIndicator = {
        node,
        name,
        arrow: arrows[direction],
        left: Math.max(marginX, Math.min(canvasSize.width - marginX, edgeX)),
        top: Math.max(marginY, Math.min(canvasSize.height - marginY, edgeY)),
      };
    }
  }
  const offscreenIndicators = locatorEnabled && nearestOffscreenIndicator
    ? [nearestOffscreenIndicator]
    : [];

  return (
    <LanguageProvider language={language}>
      <>
      <IconSprite />
      {storageError && <div className="storage-error" role="alert">{storageError}</div>}
      <Header
        treeName={`${treeName} ${translate(language, 'Family Tree')}`}
        viewMode={viewMode}
        onViewChange={setViewMode}
        onDeitySelect={setFamilyDeityPage}
        theme={theme}
        onThemeChange={setTheme}
        generations={generations}
        activeGen={activeGen}
        onGenFilter={setActiveGen}
        locatorEnabled={locatorEnabled}
        onLocatorChange={setLocatorEnabled}
        language={language}
        onLanguageChange={setLanguage}
        showZoomControl={viewMode === 'canvas' && !familyDeityPage}
        zoomPercent={familyViewNode ? familyViewZoomPercent : zoomPercent}
        zoomLabel={translate(language, familyViewNode ? 'Family view size' : 'Canvas zoom')}
        zoomMin={familyViewNode ? 50 : 0}
        onZoomChange={familyViewNode ? setFamilyViewZoomPercent : handleZoomChange}
        nodes={nodes}
        onSearchSelect={handleSearchSelect}
        itemCount={viewMode === 'table' ? tableNodes.length : visibleNodes.length}
      />
      {familyDeityPage ? (
        <FamilyDeityGallery
          deity={familyDeityPage}
          onBack={() => setFamilyDeityPage('')}
        />
      ) : personImagesNodeId !== null && nodes.some(node => node.id === personImagesNodeId) ? (
        <PersonImages
          node={nodes.find(node => node.id === personImagesNodeId)}
          language={language}
          onBack={() => setPersonImagesNodeId(null)}
          onUpdatePerson={(index, person) => update(personImagesNodeId, node => ({
            ...node,
            people: node.people.map((item, personIndex) => personIndex === index ? person : item),
          }))}
        />
      ) : familyViewNode ? (
        <FamilyView
          familyData={ramalakshmiFamilyData}
          onFamilyDataChange={setRamalakshmiFamilyData}
          onDeitySelect={setFamilyDeityPage}
          language={language}
          generations={generations}
          onSaveGeneration={handleSaveFamilyGeneration}
          onBack={() => setFamilyViewNodeId(null)}
          zoomPercent={familyViewZoomPercent}
        />
      ) : viewMode === 'table' ? (
        <TableView nodes={tableNodes} generations={generations} language={language} />
      ) : <main
        ref={canvasRef}
        className="canvas"
        style={{ backgroundPosition: `${pan.x}px ${pan.y}px` }}
        onPointerDown={handleCanvasPointerDown}
      >
        <div className="world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomPercent / 100})` }}>
          <svg className="connectors" width="1" height="1">
            {lines.map((line, i) => {
              const fromY = line.from.y;
              const toY = line.to.y;
              const midY = (fromY + toY) / 2;
              return (
                <path
                  key={i}
                  d={`M ${line.from.x} ${fromY} V ${midY} H ${line.to.x} V ${toY}`}
                  fill="none"
                  stroke="var(--connector)"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              );
            })}
          </svg>
          {visibleNodes.map(node => {
            const childCount = nodes.filter(n => n.parentId === node.id).length;
            const isFocused = focusedNodeId === node.id;
            const isBlurred = focusedNodeId && !isFocused;
            const nearEdges = nearOverlapEdges[node.id] || null;
            const gen = node.generationId ? generations.find(g => g.id === node.generationId) : null;
            const genColor = gen?.color || null;
            const genLabel = gen ? `${language === 'ta' ? 'தலைமுறை' : 'Generation'} ${formatGen(gen.number, gen.format)}` : null;
            const searchShine = searchHighlight?.id === node.id ? searchHighlight.animation : '';
            const cardNode = { ...node, childCount, isFocused, isBlurred, nearEdges, genLabel, genColor, searchShine };
            const cardBg = node.color || (genColor ? `color-mix(in srgb, ${genColor} 15%, var(--card))` : undefined);
            const rootColor = node.isRoot && node.color ? node.color : undefined;
            const edgeShadows = [];
            if (nearEdges) {
              const c = '#e5d9a8';
              if (nearEdges.includes('left')) edgeShadows.push(`inset 3px 0 0 ${c}`);
              if (nearEdges.includes('right')) edgeShadows.push(`inset -3px 0 0 ${c}`);
              if (nearEdges.includes('top')) edgeShadows.push(`inset 0 3px 0 ${c}`);
              if (nearEdges.includes('bottom')) edgeShadows.push(`inset 0 -3px 0 ${c}`);
            }
            const style = {
              left: node.x,
              top: node.y,
              ...(cardBg && { background: cardBg }),
              ...(rootColor && {
                borderColor: rootColor,
                boxShadow: `0 0 0 4px ${rootColor}33, 0 4px 20px rgba(0,0,0,.08)`,
              }),
              ...(edgeShadows.length && !rootColor && {
                boxShadow: edgeShadows.join(', '),
              }),
              ...(edgeShadows.length && rootColor && {
                boxShadow: `0 0 0 4px ${rootColor}33, ${edgeShadows.join(', ')}`,
              }),
            };
            const isRootPartner = node.isRoot && node.type === 'partner';
            const singleCardNode = isRootPartner
              ? { ...cardNode, people: node.people.slice(0, 1) }
              : cardNode;
            return node.type === 'partner' && !isRootPartner ? (
              <PartnerCard key={node.id} node={cardNode} style={style} {...handlers} />
            ) : (
              <SingleCard key={node.id} node={singleCardNode} style={style} {...handlers} />
            );
          })}
        </div>
        {offscreenIndicators.map(({ node, name, arrow, left, top }) => (
          <button
            key={node.id}
            type="button"
            className="offscreen-node-indicator"
            style={{ left, top }}
            title={`${translate(language, 'Locate')} ${name}`}
            aria-label={`${translate(language, 'Locate off-screen node')} ${name}`}
            onPointerDown={event => event.stopPropagation()}
            onClick={event => {
              event.stopPropagation();
              setPan({
                x: canvasSize.width / 2 - node.x * zoomPercent / 100,
                y: canvasSize.height / 2 - node.y * zoomPercent / 100,
              });
            }}
          >
            <span className="offscreen-node-arrow" aria-hidden="true">{arrow}</span>
            <span className="offscreen-node-name">{name}</span>
          </button>
        ))}
      </main>}
      {ctxNode && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          node={ctxNode}
          groups={groups}
          onClose={() => setCtxMenu(null)}
          onDelete={handlers.onDelete}
          onEdit={(id) => setEditingNodeId(id)}
          onSetTamilNames={(id, tamilNames) => update(id, node => ({
            ...node,
            people: node.people.map((person, index) => ({
              ...person,
              nameTa: (tamilNames[index] || '').trim(),
            })),
          }))}
          onSetColor={(id, color) => update(id, n => ({ ...n, color }))}
          onSetDescription={(id, description) => update(id, n => ({ ...n, description }))}
          onSetGroup={(id, group) => update(id, n => ({ ...n, group }))}
          onSetGeneration={(id) => setGenDialogNodeId(id)}
          onSetBirthOrder={handleSetBirthOrder}
          showViewFamily={ctxNode.id === VIEW_FAMILY_NODE_ID}
          onViewFamily={handleViewFamily}
          onOpenPersonImages={setPersonImagesNodeId}
        />
      )}
      {genDialogNodeId && (() => {
        const targetNode = nodes.find(n => n.id === genDialogNodeId);
        if (!targetNode) return null;
        return (
          <GenerationDialog
            node={targetNode}
            generations={generations}
            allNodes={nodes}
            language={language}
            onClose={() => setGenDialogNodeId(null)}
            onSave={(gen, isNew, selectedIds) => {
              recordHistory();
              const updatedGens = isNew
                ? [...generations, gen]
                : generations.map(g => g.id === gen.id ? gen : g);
              setGenerations(updatedGens);
              setNodes(ns => ns.map(n => {
                if (selectedIds.includes(n.id)) {
                  return { ...n, generationId: gen.id };
                }
                return n;
              }));
            }}
          />
        );
      })()}
      {pendingDeleteId !== null && (
        <DeleteConfirmDialog
          onClose={() => setPendingDeleteId(null)}
          onConfirm={confirmDeleteNode}
          confirmationPhrase="DELETE NODE"
        />
      )}
      </>
    </LanguageProvider>
  );
}
