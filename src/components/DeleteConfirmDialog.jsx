import { useEffect, useState } from 'react';
import { translate, useLanguage } from '../language.jsx';

export default function DeleteConfirmDialog({
  onClose,
  onConfirm,
  title = 'Confirm deletion',
  description = "This also deletes this node's descendants.",
  confirmLabel = 'Delete',
  confirmationPhrase = 'DELETE',
  requireTypedConfirmation = true,
  hideConfirmationPrompt = false,
  isSubmitting = false,
  error = '',
}) {
  const language = useLanguage();
  const text = value => translate(language, value);
  const [confirmation, setConfirmation] = useState('');
  const expectedConfirmation = text(confirmationPhrase);
  const showConfirmationPrompt = !hideConfirmationPrompt
    && !['DELETE NODE', 'DELETE DESC'].includes(confirmationPhrase);
  const canDelete = !requireTypedConfirmation
    || confirmation.trim().toLocaleUpperCase() === expectedConfirmation.toLocaleUpperCase();

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (canDelete && !isSubmitting) onConfirm();
  };

  return (
    <div
      className="delete-confirm-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="delete-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-confirm-title"
        aria-describedby="delete-confirm-description"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="delete-confirm-heading">
          <span className="delete-confirm-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3" />
            </svg>
          </span>
          <div>
            <h2 className="delete-confirm-title" id="delete-confirm-title">{text(title)}</h2>
            <p className="delete-confirm-description" id="delete-confirm-description">
              {text(description)}
            </p>
          </div>
        </div>
        <form onSubmit={handleSubmit}>
          {requireTypedConfirmation && (
            <>
              {showConfirmationPrompt && (
                <label className="delete-confirm-label" htmlFor="delete-confirm-input">
                  {text(`Type ${confirmationPhrase} to confirm`)}
                </label>
              )}
              <input
                id="delete-confirm-input"
                className="delete-confirm-input"
                type="text"
                value={confirmation}
                aria-label={showConfirmationPrompt ? undefined : text('Confirmation')}
                onChange={(event) => setConfirmation(event.target.value)}
                disabled={isSubmitting}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck="false"
                autoFocus
              />
            </>
          )}
          {error && <p className="delete-confirm-error" role="alert">{error}</p>}
          <div className="delete-confirm-actions">
            <button type="button" className="delete-confirm-cancel" onClick={onClose} disabled={isSubmitting}>{text('Cancel')}</button>
            <button type="submit" className="delete-confirm-submit" disabled={!canDelete || isSubmitting}>
              {isSubmitting ? text('Deleting…') : text(confirmLabel)}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
