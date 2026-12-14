import { useState, useRef, useEffect, useLayoutEffect } from 'react';

const COLORS = [
  { label: 'None', value: '' },
  { label: 'Blue', value: '#dbeafe' },
  { label: 'Green', value: '#dcfce7' },
  { label: 'Yellow', value: '#fef9c3' },
  { label: 'Pink', value: '#fce7f3' },
  { label: 'Purple', value: '#f3e8ff' },
  { label: 'Orange', value: '#ffedd5' },
  { label: 'Red', value: '#fee2e2' },
  { label: 'Teal', value: '#ccfbf1' },
];

export default function ContextMenu({ x, y, node, groups, onClose, onDelete, onEdit, onSetTamilNames, onSetColor, onSetDescription, onSetGroup, onSetGeneration, onSetBirthOrder, showViewFamily = false, onViewFamily }) {
  const [sub, setSub] = useState(null);
  const existing = typeof node.description === 'object' && node.description ? node.description : { en: node.description || '', ta: '' };
  const [descEn, setDescEn] = useState(existing.en);
  const [descTa, setDescTa] = useState(existing.ta);
  const [descTab, setDescTab] = useState('en');
  const [tamilNames, setTamilNames] = useState(() => node.people.map(person => person.nameTa || ''));
  const [groupName, setGroupName] = useState('');
  const [birthOrder, setBirthOrder] = useState(node.birthOrder == null ? '' : String(node.birthOrder));
  const [birthOrderError, setBirthOrderError] = useState('');
  const colorRef = useRef(null);
  const menuRef = useRef(null);
  const [menuPosition, setMenuPosition] = useState({ x, y });
  const hasTamilNames = node.people.some(person => person.nameTa?.trim());
  const tamilNamesLabel = node.people.length > 1 ? 'Tamil Names' : 'Tamil Name';

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const { width, height } = menu.getBoundingClientRect();
    const margin = 8;
    setMenuPosition({
      x: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      y: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
    });
  }, [x, y, sub, node.id]);

  useEffect(() => {
    const el = colorRef.current;
    if (!el) return;
    const handler = (e) => { onSetColor(node.id, e.target.value); onClose(); };
    el.addEventListener('change', handler);
    return () => el.removeEventListener('change', handler);
  }, [sub, node.id, onSetColor, onClose]);

  const handleDescSave = () => {
    onSetDescription(node.id, { en: descEn, ta: descTa });
    onClose();
  };

  const handleTamilNamesSave = (event) => {
    event.preventDefault();
    onSetTamilNames(node.id, tamilNames);
    onClose();
  };

  const handleGroupSelect = (g) => {
    onSetGroup(node.id, g);
    onClose();
  };

  const handleNewGroup = (e) => {
    e.preventDefault();
    if (groupName.trim()) {
      onSetGroup(node.id, groupName.trim());
      onClose();
    }
  };

  const handleBirthOrderSave = (e) => {
    e.preventDefault();
    const value = Number(birthOrder);
    if (!Number.isSafeInteger(value) || value < 1) {
      setBirthOrderError('Enter a whole number greater than 0.');
      return;
    }
    const error = onSetBirthOrder(node.id, value);
    if (error) {
      setBirthOrderError(error);
      return;
    }
    onClose();
  };

  const handleBirthOrderClear = () => {
    const error = onSetBirthOrder(node.id, null);
    if (error) {
      setBirthOrderError(error);
      return;
    }
    onClose();
  };

  return (
    <div className="ctx-overlay" onMouseDown={onClose}>
      <div ref={menuRef} className="ctx-menu" style={{ left: menuPosition.x, top: menuPosition.y }} onMouseDown={(e) => e.stopPropagation()}>
        {sub === null && (
          <>
            {showViewFamily && (
              <button className="ctx-item" onClick={() => { onViewFamily(node.id); onClose(); }}>
                View Family
              </button>
            )}
            <button className="ctx-item" onClick={() => { onEdit(node.id); onClose(); }}>Edit Name</button>
            <button className="ctx-item" onClick={() => setSub('tamil-names')}>
              {hasTamilNames ? 'Edit' : 'Add'} {tamilNamesLabel}
            </button>
            <button className="ctx-item" onClick={() => { onDelete(node.id); onClose(); }}>Delete</button>
            <button className="ctx-item" onClick={() => setSub('color')}>Color</button>
            {(existing.en || existing.ta) ? (
              <>
                <button className="ctx-item" onClick={() => setSub('desc')}>Edit Description</button>
                <button className="ctx-item ctx-danger" onClick={() => { onSetDescription(node.id, { en: '', ta: '' }); onClose(); }}>Delete Description</button>
              </>
            ) : (
              <button className="ctx-item" onClick={() => setSub('desc')}>Add Description</button>
            )}
            <button className="ctx-item" onClick={() => setSub('group')}>Group</button>
            <button className="ctx-item" onClick={() => { onSetGeneration(node.id); onClose(); }}>Set Generation</button>
            <button className="ctx-item" onClick={() => setSub('birth-order')}>Set Birth Order</button>
          </>
        )}

        {sub === 'color' && (
          <>
            <div className="ctx-header">
              <button className="ctx-back" onClick={() => setSub(null)}>&larr;</button>
              <span>Pick Color</span>
            </div>
            <div className="ctx-colors">
              {COLORS.map(c => (
                <button
                  key={c.label}
                  className={`ctx-swatch ${node.color === c.value ? 'active' : ''}`}
                  style={{ background: c.value || 'var(--card)' }}
                  title={c.label}
                  onClick={() => { onSetColor(node.id, c.value); onClose(); }}
                />
              ))}
              <label className="ctx-swatch ctx-custom-color" title="Custom color">
                <span>+</span>
                <input
                  ref={colorRef}
                  type="color"
                  defaultValue={node.color || '#ffffff'}
                />
              </label>
            </div>
          </>
        )}

        {sub === 'desc' && (
          <>
            <div className="ctx-header">
              <button className="ctx-back" onClick={() => setSub(null)}>&larr;</button>
              <span>Description</span>
            </div>
            <div className="ctx-desc-tabs">
              <button className={`ctx-desc-tab ${descTab === 'en' ? 'active' : ''}`} onClick={() => setDescTab('en')}>English</button>
              <button className={`ctx-desc-tab ${descTab === 'ta' ? 'active' : ''}`} onClick={() => setDescTab('ta')}>தமிழ்</button>
            </div>
            {descTab === 'en' && (
              <textarea
                className="ctx-textarea"
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                placeholder="Add description in English..."
                rows={3}
                autoFocus
              />
            )}
            {descTab === 'ta' && (
              <textarea
                className="ctx-textarea"
                value={descTa}
                onChange={(e) => setDescTa(e.target.value)}
                placeholder="தமிழில் விவரணை சேர்க்கவும்..."
                rows={3}
                autoFocus
              />
            )}
            <button className="ctx-item ctx-save" onClick={handleDescSave}>Save</button>
          </>
        )}

        {sub === 'tamil-names' && (
          <>
            <div className="ctx-header">
              <button type="button" className="ctx-back" onClick={() => setSub(null)}>&larr;</button>
              <span>{hasTamilNames ? 'Edit' : 'Add'} {tamilNamesLabel}</span>
            </div>
            <form className="ctx-tamil-names-form" onSubmit={handleTamilNamesSave}>
              {node.people.map((person, index) => (
                <label className="ctx-tamil-name-field" key={`${node.id}-${index}`}>
                  <span className="ctx-tamil-name-label">{person.name || `Person ${index + 1}`}</span>
                  <input
                    className="ctx-input"
                    type="text"
                    value={tamilNames[index] || ''}
                    onChange={event => {
                      const value = event.target.value;
                      setTamilNames(names => names.map((name, nameIndex) => nameIndex === index ? value : name));
                    }}
                    placeholder="தமிழ் பெயரை உள்ளிடவும்"
                    autoFocus={index === 0}
                  />
                </label>
              ))}
              <button type="submit" className="ctx-item ctx-save">
                Save {tamilNamesLabel}
              </button>
            </form>
          </>
        )}

        {sub === 'group' && (
          <>
            <div className="ctx-header">
              <button className="ctx-back" onClick={() => setSub(null)}>&larr;</button>
              <span>Group</span>
            </div>
            {node.group && (
              <button className="ctx-item" onClick={() => handleGroupSelect('')}>Remove from group</button>
            )}
            {groups.filter(g => g).map(g => (
              <button
                key={g}
                className={`ctx-item ${node.group === g ? 'active' : ''}`}
                onClick={() => handleGroupSelect(g)}
              >{g}</button>
            ))}
            <form className="ctx-new-group" onSubmit={handleNewGroup}>
              <input
                className="ctx-input"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="New group name..."
                autoFocus
              />
              <button type="submit" className="ctx-item ctx-save" disabled={!groupName.trim()}>Add</button>
            </form>
          </>
        )}

        {sub === 'birth-order' && (
          <>
            <div className="ctx-header">
              <button className="ctx-back" onClick={() => setSub(null)}>&larr;</button>
              <span>Set Birth Order</span>
            </div>
            <form className="ctx-birth-order-form" onSubmit={handleBirthOrderSave}>
              <label className="ctx-birth-order-label" htmlFor="ctx-birth-order">Birth order</label>
              <input
                id="ctx-birth-order"
                className="ctx-input"
                type="number"
                min="1"
                step="1"
                required
                autoFocus
                value={birthOrder}
                onChange={e => {
                  setBirthOrder(e.target.value);
                  setBirthOrderError('');
                }}
              />
              {birthOrderError && <p className="ctx-birth-order-error" role="alert">{birthOrderError}</p>}
              <button type="submit" className="ctx-item ctx-save">Save</button>
              {node.birthOrder != null && (
                <button type="button" className="ctx-item ctx-danger" onClick={handleBirthOrderClear}>
                  Clear birth order
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
