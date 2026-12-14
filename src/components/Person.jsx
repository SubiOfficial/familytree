import { useEffect, useRef, useState } from 'react';
import { CameraIcon } from './Icons.jsx';
import { getPersonName } from '../personName.js';
import ImageCropDialog from './ImageCropDialog.jsx';

export default function Person({ nodeId, index, person, photoLabel, language = 'en', locked = false, onChange, onGenderDetect }) {
  const fileRef = useRef(null);
  const nameRef = useRef(null);
  const photoWrapRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [imageError, setImageError] = useState('');
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const displayName = getPersonName(person, language);

  useEffect(() => {
    if (!photoMenuOpen) return undefined;
    const closeOnOutsideClick = event => {
      if (!photoWrapRef.current?.contains(event.target)) setPhotoMenuOpen(false);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') setPhotoMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [photoMenuOpen]);

  const pickPhoto = (event) => {
    event?.stopPropagation();
    if (!locked) fileRef.current?.click();
  };

  const togglePhotoMenu = event => {
    event.stopPropagation();
    if (locked) return;
    if (person.img) setPhotoMenuOpen(open => !open);
    else pickPhoto(event);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError('');
    setPhotoMenuOpen(false);
    if (!file.type.startsWith('image/')) {
      setImageError('Choose an image file.');
      return;
    }
    setCropFile(file);
  };

  const saveCroppedImage = image => {
    onChange?.({ ...person, img: image });
    setCropFile(null);
  };

  const removePhoto = event => {
    event.stopPropagation();
    onChange?.({ ...person, img: '' });
    setPhotoMenuOpen(false);
    setImageError('');
  };

  const startEdit = (e) => {
    if (locked) return;
    e.stopPropagation();
    setEditing(true);
    requestAnimationFrame(() => {
      const el = nameRef.current;
      if (!el) return;
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    });
  };

  const finishEdit = (e) => {
    setEditing(false);
    let raw = e.currentTarget.innerText.trim() || 'Unknown';
    let gender = null;
    const genderMatch = raw.match(/\s*\((m|f)\)\s*$/i);
    if (genderMatch) {
      gender = genderMatch[1].toLowerCase() === 'm' ? 'male' : 'female';
      raw = raw.replace(/\s*\((m|f)\)\s*$/i, '').trim() || 'Unknown';
    }
    e.currentTarget.innerText = raw;
    onChange?.({ ...person, [language === 'ta' ? 'nameTa' : 'name']: raw });
    if (gender) onGenderDetect?.(gender);
  };

  return (
    <div className="person">
      <div className="person-photo-wrap" ref={photoWrapRef}>
        <div
          className="photo"
          role="button"
          tabIndex={locked ? -1 : 0}
          aria-label={person.img ? `${photoLabel}; photo options` : photoLabel}
          aria-haspopup={person.img ? 'menu' : undefined}
          aria-expanded={person.img ? photoMenuOpen : undefined}
          style={person.img ? { backgroundImage: `url(${person.img})` } : undefined}
          onClick={togglePhotoMenu}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              togglePhotoMenu(event);
            }
          }}
        >
          {person.img ? null : <CameraIcon />}
        </div>
        {photoMenuOpen && person.img && (
          <div className="person-photo-menu" role="menu" onClick={event => event.stopPropagation()}>
            <button type="button" role="menuitem" onClick={event => pickPhoto(event)}>Change photo</button>
            <button type="button" role="menuitem" onClick={removePhoto}>Remove photo</button>
          </div>
        )}
      </div>
      <div
        ref={nameRef}
        className="nm"
        data-ph="Name"
        contentEditable={editing}
        suppressContentEditableWarning
        onDoubleClick={startEdit}
        onBlur={finishEdit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      >
        {displayName}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        id={`file-${nodeId}-${index}`}
        hidden
        onChange={onFile}
      />
      {imageError && <span className="person-image-error" role="alert">{imageError}</span>}
      {cropFile && (
        <ImageCropDialog
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onSave={saveCroppedImage}
        />
      )}
    </div>
  );
}
