import assert from 'node:assert/strict';
import test from 'node:test';
import { createFamilyNode } from '../src/familyNode.js';

test('creates one blank family node explicitly associated with the selected person', () => {
  const selectedNodeId = 24;
  const familyNode = createFamilyNode(selectedNodeId, 25, 480, 200);

  assert.equal(familyNode.type, 'single');
  assert.equal(familyNode.people.length, 1);
  assert.equal(familyNode.people[0].name, '');
  assert.equal(familyNode.familyRootId, selectedNodeId);
  assert.equal(familyNode.familyPartnerOf, selectedNodeId);
  assert.equal(familyNode.parentId, null);
  assert.deepEqual({ x: familyNode.x, y: familyNode.y }, { x: 480, y: 200 });
  assert.notEqual(familyNode.id, familyNode.people[0].id);
  assert.ok(familyNode.people[0].id);
});

test('allows an extended family member to own a separate family node', () => {
  const familyNode = createFamilyNode(24, 26, 800, 200, 25);

  assert.equal(familyNode.familyRootId, 24);
  assert.equal(familyNode.familyPartnerOf, 25);
});
