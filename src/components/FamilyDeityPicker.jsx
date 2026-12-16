import { useEffect, useRef, useState } from 'react';
import { translate } from '../language.jsx';
import { FamilyDeityIcon } from './Icons.jsx';

const DEITIES = ['கொன்றையாண்டி அய்யனார்', 'கருப்பஞானியர்'];

function loadSelectedDeity(deities) {
  try {
    const saved = localStorage.getItem('familytree-selected-deity');
    return deities.includes(saved) ? saved : '';
  } catch {
    return '';
  }
}

export default function FamilyDeityPicker({ onSelect, extraDeities = [], language = 'en' }) {
  const text = value => translate(language, value);
  const deityOptions = [...DEITIES, ...extraDeities];
  const [selectedDeity, setSelectedDeity] = useState(() => loadSelectedDeity(deityOptions));
  const [showMenu, setShowMenu] = useState(false);
  const pickerRef = useRef(null);

  useEffect(() => {
    const syncSelectedDeity = (event) => {
      setSelectedDeity(deityOptions.includes(event.detail) ? event.detail : '');
    };
    window.addEventListener('familytree-deity-selected', syncSelectedDeity);
    return () => window.removeEventListener('familytree-deity-selected', syncSelectedDeity);
  }, [deityOptions.join('|')]);

  useEffect(() => {
    if (!showMenu) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!pickerRef.current?.contains(event.target)) setShowMenu(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowMenu(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showMenu]);

  const selectDeity = (deity) => {
    setSelectedDeity(deity);
    setShowMenu(false);
    try {
      localStorage.setItem('familytree-selected-deity', deity);
    } catch {}
    window.dispatchEvent(new CustomEvent('familytree-deity-selected', { detail: deity }));
    onSelect(deity);
  };

  return (
    <div className="header-dropdown-wrap family-deity-picker-wrap" ref={pickerRef}>
      <button
        type="button"
        className="header-btn family-deity-picker"
        aria-expanded={showMenu}
        aria-haspopup="menu"
        onClick={() => setShowMenu(open => !open)}
      >
        <FamilyDeityIcon />
        <span>{text('Family Deity')}</span>
        <span className="family-deity-chevron" aria-hidden="true">▾</span>
      </button>
      {showMenu && (
        <div className="header-dropdown family-deity-menu" role="menu">
          {deityOptions.map(deity => (
            <button
              type="button"
              key={deity}
              role="menuitem"
              className={`hd-item ${selectedDeity === deity ? 'active' : ''}`}
              onClick={() => selectDeity(deity)}
            >
              {deity}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
