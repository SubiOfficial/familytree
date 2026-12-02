import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBirthOrder } from '../src/birthOrder.js';
import { reorderSiblingNodesByBirthOrder } from '../src/treeLayout.js';

test('formats birth order with correct ordinal suffixes', () => {
  const cases = [
    [1, '1st'],
    [2, '2nd'],
    [3, '3rd'],
    [4, '4th'],
    [11, '11th'],
    [12, '12th'],
    [13, '13th'],
    [21, '21st'],
    [22, '22nd'],
    [23, '23rd'],
    [111, '111th'],
  ];

  for (const [value, expected] of cases) {
    assert.equal(formatBirthOrder(value), expected);
  }
});

test('orders siblings by birth order and moves their descendants with them', () => {
  const nodes = [
    { id: 1, parentId: null, x: 0, y: 0 },
    { id: 2, parentId: 1, x: 0, y: 250, birthOrder: 2 },
    { id: 3, parentId: 1, x: 260, y: 250, birthOrder: 1 },
    { id: 4, parentId: 1, x: -260, y: 250 },
    { id: 5, parentId: 3, x: 260, y: 500 },
    { id: 6, parentId: 99, x: 500, y: 0 },
  ];

  const reordered = reorderSiblingNodesByBirthOrder(nodes, 1);
  const byId = new Map(reordered.map(node => [node.id, node]));

  assert.equal(byId.get(3).x, -260);
  assert.equal(byId.get(2).x, 0);
  assert.equal(byId.get(4).x, 260);
  assert.deepEqual({ x: byId.get(5).x, y: byId.get(5).y }, { x: -260, y: 500 });
  assert.deepEqual({ x: byId.get(6).x, y: byId.get(6).y }, { x: 500, y: 0 });
});
