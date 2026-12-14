import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRamalakshmiPerson,
  isValidRamalakshmiFamily,
  normalizeRamalakshmiFamily,
  ramalakshmiFamily,
  removeRamalakshmiEntity,
  updateRamalakshmiCardMember,
  updateRamalakshmiEntity,
} from '../src/ramalakshmiFamily.js';

test('defines the requested Ramalakshmi family hierarchy with unique IDs', () => {
  const root = ramalakshmiFamily.familyTree.root;
  const [selectedFamily, siblingFamily] = root.children;
  const ids = [];

  const collectIds = family => {
    ids.push(family.id, ...family.members.map(member => member.id));
    for (const child of family.children) {
      if (child.type === 'couple') {
        collectIds(child);
      } else {
        ids.push(child.id);
      }
    }
  };
  collectIds(root);
  ramalakshmiFamily.additionalCouples.forEach(collectIds);

  assert.equal(root.members.map(member => member.name).join(' & '), 'Krishnan & Karuppayammal');
  assert.deepEqual(
    selectedFamily.members.map(member => member.name),
    ['Rama Lakshmi', 'Karuppa Samy'],
  );
  assert.deepEqual(
    siblingFamily.members.map(member => member.name),
    ['Lakshmanan', 'Backiyam'],
  );
  assert.deepEqual(
    selectedFamily.children.map(child => child.name),
    ['Backiya Lakshmi', 'Gnana Subramaniyam'],
  );
  assert.deepEqual(
    siblingFamily.children.map(child => child.name),
    ['Deva Dharshini', 'Dhivya Dharshini'],
  );
  assert.deepEqual(
    ramalakshmiFamily.additionalCouples[0].members.map(member => member.name),
    ['Gnaniyar', 'Backiyam'],
  );
  assert.equal(root.position, 'main');
  assert.equal(ramalakshmiFamily.additionalCouples[0].position, 'right_of_family_001');
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(isValidRamalakshmiFamily(ramalakshmiFamily), true);
});

test('migrates older saved family data to include top-level additional couples', () => {
  const saved = JSON.parse(JSON.stringify(ramalakshmiFamily));
  delete saved.additionalCouples;

  const normalized = normalizeRamalakshmiFamily(saved);
  assert.equal(normalized.familyTree.root.sideFamilies, undefined);
  assert.equal(normalized.additionalCouples[0].position, 'right_of_family_001');
  assert.equal(isValidRamalakshmiFamily(normalized), true);

  const legacySideFamily = JSON.parse(JSON.stringify(saved));
  legacySideFamily.familyTree.root.sideFamilies = [
    { ...ramalakshmiFamily.additionalCouples[0], position: undefined },
  ];
  const migratedSideFamily = normalizeRamalakshmiFamily(legacySideFamily);
  assert.equal(migratedSideFamily.familyTree.root.sideFamilies, undefined);
  assert.equal(migratedSideFamily.additionalCouples[0].position, 'right_of_family_001');

  const explicitlyEmpty = normalizeRamalakshmiFamily({
    ...saved,
    additionalCouples: [],
  });
  assert.deepEqual(explicitlyEmpty.additionalCouples, []);
});

test('creates unique editable family members', () => {
  const first = createRamalakshmiPerson();
  const second = createRamalakshmiPerson('Partner');

  assert.notEqual(first.id, second.id);
  assert.equal(first.name, 'Add Name');
  assert.deepEqual(first.children, []);
});

test('updates and deletes focused family data without changing the source tree', () => {
  const original = JSON.parse(JSON.stringify(ramalakshmiFamily.familyTree.root));
  const renamed = updateRamalakshmiCardMember(
    original,
    'family_002',
    0,
    { name: 'Rama Lakshmi Updated' },
  );
  const collapsed = updateRamalakshmiEntity(
    renamed,
    'family_003',
    family => ({ ...family, collapsed: true }),
  );
  const deleted = removeRamalakshmiEntity(collapsed, 'person_009');

  assert.equal(original.children[0].members[0].name, 'Rama Lakshmi');
  assert.equal(renamed.children[0].members[0].name, 'Rama Lakshmi Updated');
  assert.equal(deleted.children[1].children.length, 1);
  assert.equal(deleted.children[1].collapsed, true);
});
