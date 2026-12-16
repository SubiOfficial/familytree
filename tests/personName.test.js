import test from 'node:test';
import assert from 'node:assert/strict';
import { getPersonName, transliterateToTamil } from '../src/personName.js';

test('uses saved Tamil names and preserves English names when English is selected', () => {
  const person = { name: 'Karuppa Gnaniyar', nameTa: 'கருப்ப ஞானியார்' };

  assert.equal(getPersonName(person, 'ta'), 'கருப்ப ஞானியார்');
  assert.equal(getPersonName(person, 'en'), 'Karuppa Gnaniyar');
});

test('uses Tamil spellings for the known family roster and transliterates other names', () => {
  assert.equal(getPersonName({ name: 'Karuppa Gnaniyar' }, 'ta'), 'கருப்ப ஞானியார்');
  assert.equal(transliterateToTamil('ko'), 'கொ');
});
