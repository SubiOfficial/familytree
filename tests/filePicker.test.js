import test from 'node:test';
import assert from 'node:assert/strict';
import { openFilePicker } from '../src/filePicker.js';

test('opens native picker when supported', () => {
  let pickerCalls = 0;
  let clickCalls = 0;
  const input = {
    showPicker() {
      pickerCalls += 1;
    },
    click() {
      clickCalls += 1;
    },
  };

  openFilePicker(input);

  assert.equal(pickerCalls, 1);
  assert.equal(clickCalls, 0);
});

test('falls back to input click when native picker is unavailable or blocked', () => {
  for (const input of [
    { clickCalls: 0, click() { this.clickCalls += 1; } },
    {
      clickCalls: 0,
      showPicker() { throw new DOMException('Picker blocked', 'NotAllowedError'); },
      click() { this.clickCalls += 1; },
    },
    {
      clickCalls: 0,
      showPicker() { throw new DOMException('Picker is unavailable here', 'SecurityError'); },
      click() { this.clickCalls += 1; },
    },
  ]) {
    openFilePicker(input);
    assert.equal(input.clickCalls, 1);
  }
});
