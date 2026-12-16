export function openFilePicker(input) {
  if (!input) return;

  if (typeof input.showPicker === 'function') {
    try {
      input.showPicker();
      return;
    } catch (error) {
      if (!['NotAllowedError', 'InvalidStateError', 'SecurityError'].includes(error.name)) {
        throw error;
      }
    }
  }

  input.click();
}
