import { useEffect, useRef, useState } from 'react';

const DEITIES = ['கொன்றையாண்டி அய்யனார்', 'கருப்பஞானியர்'];

function loadSelectedDeity() {
  try {
    const saved = localStorage.getItem('familytree-selected-deity');
    return DEITIES.includes(saved) ? saved : '';
  } catch {
    return '';
  }
}

export default function FamilyDeityPicker({ onSelect }) {
  const [selectedDeity, setSelectedDeity] = useState(loadSelectedDeity);
  const [showMenu, setShowMenu] = useState(false);
  const pickerRef = useRef(null);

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
        <span>Family Deity</span>
        <span className="family-deity-chevron" aria-hidden="true">▾</span>
      </button>
      {showMenu && (
        <div className="header-dropdown family-deity-menu" role="menu">
          {DEITIES.map(deity => (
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
