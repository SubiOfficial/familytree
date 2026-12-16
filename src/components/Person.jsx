import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CameraIcon } from './Icons.jsx';
import { getPersonName } from '../personName.js';
import { openFilePicker } from '../filePicker.js';
import ImageCropDialog from './ImageCropDialog.jsx';
import DeleteConfirmDialog from './DeleteConfirmDialog.jsx';
import { translate } from '../language.jsx';

const PHOTO_VIEW_SIZE = 400;

function clampPhotoPan(pan, naturalSize, frameSize, zoom) {
  if (!naturalSize) return { x: 0, y: 0 };
  const fitScale = Math.min(
    frameSize.width / naturalSize.width,
    frameSize.height / naturalSize.height,
  );
  const maxX = Math.max(0, (naturalSize.width * fitScale * zoom - frameSize.width) / 2);
  const maxY = Math.max(0, (naturalSize.height * fitScale * zoom - frameSize.height) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, pan.x)),
    y: Math.max(-maxY, Math.min(maxY, pan.y)),
  };
}

export default function Person({ nodeId, index, person, photoLabel, language = 'en', locked = false, onChange, onGenderDetect }) {
  const text = value => translate(language, value);
  const fileRef = useRef(null);
  const nameRef = useRef(null);
  const photoWrapRef = useRef(null);
  const photoFrameRef = useRef(null);
  const photoDragRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [imageError, setImageError] = useState('');
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [pendingPhotoRemoval, setPendingPhotoRemoval] = useState(false);
  const [viewPhotoOpen, setViewPhotoOpen] = useState(false);
  const [photoZoom, setPhotoZoom] = useState(1);
  const [photoPan, setPhotoPan] = useState({ x: 0, y: 0 });
  const [photoNaturalSize, setPhotoNaturalSize] = useState(null);
  const [photoFrameSize, setPhotoFrameSize] = useState({
    width: PHOTO_VIEW_SIZE,
    height: PHOTO_VIEW_SIZE,
  });
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [photoLoadError, setPhotoLoadError] = useState(false);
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

  useEffect(() => {
    if (!viewPhotoOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setViewPhotoOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [viewPhotoOpen]);

  useEffect(() => {
    if (!viewPhotoOpen || !photoFrameRef.current) return undefined;
    const frame = photoFrameRef.current;
    const updateSize = () => {
      const { width, height } = frame.getBoundingClientRect();
      setPhotoFrameSize({ width, height });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [viewPhotoOpen]);

  const pickPhoto = (event) => {
    event?.stopPropagation();
    if (!locked) openFilePicker(fileRef.current);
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
      setImageError(text('Choose an image file.'));
      return;
    }
    setCropFile(file);
  };

  const saveCroppedImage = image => {
    const savedImage = {
      id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      original: image.original,
      cropped: image.cropped,
      createdAt: new Date().toISOString(),
    };
    const previousImages = Array.isArray(person.images) && person.images.length
      ? person.images
      : person.img
        ? [{ id: 'legacy', original: person.img, cropped: person.img }]
        : [];
    onChange?.({
      ...person,
      img: savedImage.cropped,
      activeImageId: savedImage.id,
      images: [...previousImages, savedImage],
    });
    setCropFile(null);
  };

  const removePhoto = event => {
    event.stopPropagation();
    setPhotoMenuOpen(false);
    setPendingPhotoRemoval(true);
  };

  const confirmPhotoRemoval = () => {
    onChange?.({ ...person, img: '', activeImageId: '' });
    setPendingPhotoRemoval(false);
    setImageError('');
  };

  const openPhotoViewer = () => {
    setPhotoZoom(1);
    setPhotoPan({ x: 0, y: 0 });
    setPhotoNaturalSize(null);
    setPhotoFrameSize({ width: PHOTO_VIEW_SIZE, height: PHOTO_VIEW_SIZE });
    setPhotoLoaded(false);
    setPhotoLoadError(false);
    setViewPhotoOpen(true);
    setPhotoMenuOpen(false);
  };
  const viewerPhoto = person.images?.find(image => image.id === person.activeImageId)?.original
    || person.images?.[person.images.length - 1]?.original
    || person.img;

  const photoFitScale = photoNaturalSize
    ? Math.min(
        photoFrameSize.width / photoNaturalSize.width,
        photoFrameSize.height / photoNaturalSize.height,
      )
    : 1;
  const photoWidth = photoNaturalSize
    ? photoNaturalSize.width * photoFitScale * photoZoom
    : photoFrameSize.width;
  const photoHeight = photoNaturalSize
    ? photoNaturalSize.height * photoFitScale * photoZoom
    : photoFrameSize.height;
  const photoMaxZoom = photoNaturalSize
    ? Math.max(1, Math.min(3, 1 / photoFitScale))
    : 1;
  const boundedPhotoPan = clampPhotoPan(photoPan, photoNaturalSize, photoFrameSize, photoZoom);

  const handlePhotoZoom = amount => {
    const nextZoom = Math.max(0.5, Math.min(photoMaxZoom, photoZoom + amount));
    setPhotoZoom(nextZoom);
    setPhotoPan(currentPan => clampPhotoPan(
      currentPan,
      photoNaturalSize,
      photoFrameSize,
      nextZoom,
    ));
  };

  const handlePhotoPointerDown = event => {
    event.stopPropagation();
    if (event.target.tagName !== 'IMG' || !event.isPrimary || event.button !== 0 || photoZoom <= 1) return;
    event.preventDefault();
    photoDragRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      pan: boundedPhotoPan,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePhotoPointerMove = event => {
    event.stopPropagation();
    const drag = photoDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    setPhotoPan(clampPhotoPan({
      x: drag.pan.x + event.clientX - drag.clientX,
      y: drag.pan.y + event.clientY - drag.clientY,
    }, photoNaturalSize, photoFrameSize, photoZoom));
  };

  const finishPhotoDrag = event => {
    event.stopPropagation();
    if (photoDragRef.current?.pointerId === event.pointerId) photoDragRef.current = null;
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
          aria-label={person.img ? `${photoLabel}; ${text('photo options')}` : photoLabel}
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
            <button type="button" role="menuitem" onClick={openPhotoViewer}>{text('View photo')}</button>
            <button type="button" role="menuitem" onClick={event => pickPhoto(event)}>{text('Change photo')}</button>
            <button type="button" role="menuitem" onClick={removePhoto}>{text('Remove photo')}</button>
          </div>
        )}
      </div>
      {viewPhotoOpen && viewerPhoto && createPortal(
        <div
          className="family-deity-image-viewer profile-photo-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={displayName ? `${text('Profile photo of')} ${displayName}` : text('Profile photo')}
          onPointerDown={event => {
            event.stopPropagation();
            if (event.target === event.currentTarget) setViewPhotoOpen(false);
          }}
        >
          <section
            className="profile-photo-dialog"
            onPointerDown={event => event.stopPropagation()}
            onClick={event => event.stopPropagation()}
          >
            <div
              ref={photoFrameRef}
              className={`profile-photo-frame ${photoZoom > 1 ? 'is-zoomed' : ''}`}
              onPointerDown={handlePhotoPointerDown}
              onPointerMove={handlePhotoPointerMove}
              onPointerUp={finishPhotoDrag}
              onPointerCancel={finishPhotoDrag}
            >
              {!photoLoaded && !photoLoadError && <span className="profile-photo-status" role="status">{text('Loading photo…')}</span>}
              {photoLoadError ? (
                <span className="profile-photo-status" role="alert">{text('This photo could not be loaded.')}</span>
              ) : (
                <img
                  src={viewerPhoto}
                  alt={displayName ? `${displayName} ${text('profile photo')}` : text('Profile photo')}
                  draggable="false"
                  style={{
                    width: photoWidth,
                    height: photoHeight,
                    left: `calc(50% + ${boundedPhotoPan.x}px)`,
                    top: `calc(50% + ${boundedPhotoPan.y}px)`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  onLoad={event => {
                    setPhotoNaturalSize({
                      width: event.currentTarget.naturalWidth,
                      height: event.currentTarget.naturalHeight,
                    });
                    setPhotoLoaded(true);
                  }}
                  onError={() => setPhotoLoadError(true)}
                  onContextMenu={event => event.preventDefault()}
                  onDragStart={event => event.preventDefault()}
                />
              )}
            </div>
            <div className="profile-photo-zoom-controls" aria-label={text('Photo zoom controls')}>
              <button
                type="button"
                aria-label={text('Zoom out')}
                title={text('Zoom out')}
                disabled={photoZoom <= 0.5}
                onClick={() => handlePhotoZoom(-0.25)}
              >
                −
              </button>
              <output aria-live="polite">{Math.round(photoZoom * 100)}%</output>
              <button
                type="button"
                aria-label={text('Zoom in')}
                title={text('Zoom in')}
                disabled={!photoNaturalSize || photoZoom >= photoMaxZoom}
                onClick={() => handlePhotoZoom(0.25)}
              >
                +
              </button>
            </div>
          </section>
          <button
            type="button"
            className="family-deity-image-viewer-close"
            aria-label={text('Close photo viewer')}
            onPointerDown={event => event.stopPropagation()}
            onClick={() => setViewPhotoOpen(false)}
          >
            ×
          </button>
        </div>,
        document.body,
      )}
      {pendingPhotoRemoval && createPortal(
        <DeleteConfirmDialog
          title="Remove profile photo?"
          description="This photo will be removed from this family member."
          confirmLabel="Remove photo"
          onClose={() => setPendingPhotoRemoval(false)}
          onConfirm={confirmPhotoRemoval}
        />,
        document.body,
      )}
      <div
        ref={nameRef}
        className="nm"
        data-ph={text('Name')}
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
        className="file-picker-input"
        tabIndex={-1}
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
