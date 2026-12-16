import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getPersonName } from '../personName.js';
import { translate } from '../language.jsx';
import DeleteConfirmDialog from './DeleteConfirmDialog.jsx';
import ImageCropDialog from './ImageCropDialog.jsx';

function getImages(person) {
  if (Array.isArray(person.images) && person.images.length) return person.images;
  return person.img
    ? [{ id: 'legacy', original: person.img, cropped: person.img }]
    : [];
}

function createImageId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function PersonImages({ node, language, onBack, onUpdatePerson }) {
  const text = value => translate(language, value);
  const fileRef = useRef(null);
  const imageMenuRef = useRef(null);
  const [tileSize, setTileSize] = useState(300);
  const [cropFile, setCropFile] = useState(null);
  const [cropPersonIndex, setCropPersonIndex] = useState(null);
  const [pendingImage, setPendingImage] = useState(null);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [viewingImage, setViewingImage] = useState(null);
  const [pendingRemoval, setPendingRemoval] = useState(null);
  const [error, setError] = useState('');
  const [activePersonIndex, setActivePersonIndex] = useState(null);
  const [openImageMenuId, setOpenImageMenuId] = useState(null);
  const [imageName, setImageName] = useState('');
  const [imageAge, setImageAge] = useState('');
  const [imageDescription, setImageDescription] = useState('');

  useEffect(() => {
    if (!openImageMenuId) return undefined;
    const closeMenu = event => {
      if (!imageMenuRef.current?.contains(event.target)) setOpenImageMenuId(null);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') setOpenImageMenuId(null);
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [openImageMenuId]);

  const openImagePicker = index => {
    setActivePersonIndex(index);
    setPendingImage(null);
    setImageName('');
    setImageAge('');
    setImageDescription('');
    setError('');
    setShowAddPanel(true);
  };

  const selectImageFile = () => {
    fileRef.current?.click();
  };

  const handleFile = event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(text('Choose an image file.'));
      return;
    }
    setError('');
    setCropPersonIndex(activePersonIndex);
    setCropFile(file);
  };

  const saveImage = image => {
    setPendingImage(image);
    setCropFile(null);
  };

  const saveImageWithDetails = event => {
    event.preventDefault();
    const age = Number(imageAge);
    if (!pendingImage || !imageName.trim() || !Number.isInteger(age) || age < 0 || age > 150) {
      setError(text('Enter a name and a valid age.'));
      return;
    }
    const index = activePersonIndex;
    const person = node.people[index];
    const previousImages = getImages(person);
    const savedImage = {
      id: createImageId(),
      original: pendingImage.original,
      cropped: pendingImage.cropped,
      name: imageName.trim(),
      age,
      description: imageDescription.trim(),
      createdAt: new Date().toISOString(),
    };
    onUpdatePerson(index, {
      ...person,
      images: [...previousImages, savedImage],
    });
    setShowAddPanel(false);
    setPendingImage(null);
    setCropPersonIndex(null);
    setError('');
    setImageDescription('');
  };

  const cancelAddImage = () => {
    setShowAddPanel(false);
    setCropFile(null);
    setPendingImage(null);
    setCropPersonIndex(null);
    setError('');
  };

  const removePhoto = () => {
    if (!pendingRemoval) return;
    const { personIndex, imageIndex } = pendingRemoval;
    const person = node.people[personIndex];
    const previousImages = getImages(person);
    const removedImage = previousImages[imageIndex];
    const images = previousImages.filter((_image, index) => index !== imageIndex);
    const currentActiveImage = previousImages.find(image => (
      image.id === person.activeImageId || (!person.activeImageId && image.cropped === person.img)
    ));
    const removedWasActive = currentActiveImage === removedImage;
    onUpdatePerson(personIndex, {
      ...person,
      images,
      ...(removedWasActive && { img: '', activeImageId: '' }),
    });
    setPendingRemoval(null);
    setOpenImageMenuId(null);
  };

  const setAsPersonImage = (index, image) => {
    const person = node.people[index];
    onUpdatePerson(index, {
      ...person,
      img: image.cropped || image.original,
      activeImageId: image.id,
    });
    setOpenImageMenuId(null);
  };

  const nodeName = node.people.map(person => getPersonName(person, language)).filter(Boolean).join(' & ');

  return (
    <main className="person-images-page">
      <header className="person-images-header">
        <button type="button" className="person-images-back" onClick={onBack}>
          ← {text('Back')}
        </button>
        <div className="person-images-title">
          <h1>{text('Person Images')}</h1>
          <p>{nodeName}</p>
        </div>
        <label className="person-images-size">
          <span>{text('Photo size')}</span>
          <input
            type="range"
            min="300"
            max="700"
            step="50"
            value={tileSize}
            onChange={event => setTileSize(Number(event.target.value))}
            aria-label={text('Photo size')}
          />
          <output>{tileSize}px</output>
        </label>
      </header>
      <input
        ref={fileRef}
        className="file-picker-input"
        type="file"
        accept="image/*"
        onChange={handleFile}
      />
      {error && !showAddPanel && <p className="person-images-error" role="alert">{error}</p>}
      <div className="person-images-content">
        {node.people.map((person, index) => {
          const images = getImages(person);
          const activeId = person.activeImageId || images.find(image => image.cropped === person.img)?.id;
          return (
            <section className="person-images-section" key={`${node.id}-${index}`}>
              {node.people.length > 1 && <h2>{getPersonName(person, language)}</h2>}
              <div
                className="person-images-gallery"
                style={{ '--person-image-size': `${tileSize}px` }}
              >
                {images.map((image, imageIndex) => {
                  const imageId = image.id || `image-${imageIndex}`;
                  const menuId = `${index}-${imageId}`;
                  const isActive = imageId === activeId;
                  return (
                    <article className={`person-image-tile ${isActive ? 'active' : ''}`} key={imageId}>
                      <button
                        type="button"
                        className="person-image-preview"
                        onClick={() => setViewingImage(image)}
                        aria-label={`${text('View photo')} ${imageIndex + 1}`}
                      >
                        <img src={image.original || image.cropped} alt={`${getPersonName(person, language)} ${imageIndex + 1}`} />
                      </button>
                      <div className="person-image-caption">
                        <div className="person-image-caption-primary">
                          <span className="person-image-caption-label">{text('Name')}:</span>
                          <span className="person-image-caption-name">
                            {image.name || getPersonName(person, language)}
                          </span>
                          {image.age !== undefined && (
                            <span className="person-image-caption-age">
                              {text('Age')} {image.age}
                            </span>
                          )}
                        </div>
                        {image.description && (
                          <span className="person-image-caption-description" title={image.description}>
                            {image.description}
                          </span>
                        )}
                        {isActive && <span className="person-image-active-badge">{text('Active')}</span>}
                      </div>
                      <div
                        className="person-image-options"
                        ref={openImageMenuId === menuId ? imageMenuRef : null}
                      >
                        <button
                          type="button"
                          className="person-image-options-trigger"
                          aria-label={`${text('Image options')} ${imageIndex + 1}`}
                          aria-expanded={openImageMenuId === menuId}
                          onClick={() => setOpenImageMenuId(current => current === menuId ? null : menuId)}
                        >
                          ⋮
                        </button>
                        {openImageMenuId === menuId && (
                          <div className="person-image-options-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => setAsPersonImage(index, image)}
                              disabled={isActive}
                            >
                              {text('Set as profile image')}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="person-image-remove"
                              onClick={() => {
                                setPendingRemoval({ personIndex: index, imageIndex });
                                setOpenImageMenuId(null);
                              }}
                            >
                              {text('Remove photo')}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
                <button
                  type="button"
                  className="person-image-add"
                  onClick={() => openImagePicker(index)}
                  aria-label={`${text('Add image for')} ${getPersonName(person, language)}`}
                >
                  <span aria-hidden="true">+</span>
                  <small>{text('Add image')}</small>
                </button>
              </div>
            </section>
          );
        })}
      </div>
      {viewingImage && createPortal(
        <div className="person-image-viewer" role="dialog" aria-modal="true" onClick={() => setViewingImage(null)}>
          <img
            src={viewingImage.original || viewingImage.cropped}
            alt={nodeName}
            onClick={event => event.stopPropagation()}
          />
          <button type="button" onClick={() => setViewingImage(null)} aria-label={text('Close photo viewer')}>×</button>
        </div>,
        document.body,
      )}
      {showAddPanel && createPortal(
        <div className="person-image-form-overlay" onMouseDown={event => {
          if (event.target === event.currentTarget) cancelAddImage();
        }}>
          <section className="person-image-form-panel" role="dialog" aria-modal="true" aria-labelledby="person-image-form-title">
            <h2 id="person-image-form-title">{text('Add image')}</h2>
            {error && !pendingImage && <p className="person-images-error" role="alert">{error}</p>}
            {!pendingImage ? (
              <>
                <p>{text('Choose a photo to add to this person’s image history.')}</p>
                <button type="button" className="person-image-select-file" onClick={selectImageFile}>
                  {text('Choose image')}
                </button>
              </>
            ) : (
              <form onSubmit={saveImageWithDetails}>
                <img className="person-image-form-preview" src={pendingImage.cropped} alt={text('Selected image crop preview')} />
                <label>
                  <span>{text('Name')}</span>
                  <input
                    type="text"
                    value={imageName}
                    maxLength={200}
                    required
                    autoFocus
                    autoComplete="off"
                    onChange={event => setImageName(event.target.value)}
                  />
                </label>
                <label>
                  <span>{text('Age')}</span>
                  <input
                    type="number"
                    min="0"
                    max="150"
                    step="1"
                    value={imageAge}
                    required
                    autoComplete="off"
                    onChange={event => setImageAge(event.target.value)}
                  />
                </label>
                <label>
                  <span>{text('Description')}</span>
                  <textarea
                    value={imageDescription}
                    maxLength={500}
                    rows={3}
                    onChange={event => setImageDescription(event.target.value)}
                  />
                </label>
                {error && <p className="person-images-error" role="alert">{error}</p>}
                <div className="person-image-form-actions">
                  <button type="button" onClick={selectImageFile}>{text('Change image')}</button>
                  <button type="button" onClick={cancelAddImage}>{text('Cancel')}</button>
                  <button type="submit">{text('Save image')}</button>
                </div>
              </form>
            )}
            {!pendingImage && (
              <div className="person-image-form-actions">
                <button type="button" onClick={cancelAddImage}>{text('Cancel')}</button>
              </div>
            )}
          </section>
        </div>,
        document.body,
      )}
      {cropFile && (
        <ImageCropDialog
          file={cropFile}
          onCancel={() => {
            setCropFile(null);
          }}
          onSave={saveImage}
        />
      )}
      {pendingRemoval && createPortal(
        <DeleteConfirmDialog
          title="Remove photo?"
          description="This photo will be permanently removed from this person’s image history."
          confirmLabel="Remove photo"
          confirmationPhrase="DELETE IMAGE"
          hideConfirmationPrompt
          onClose={() => setPendingRemoval(null)}
          onConfirm={removePhoto}
        />,
        document.body,
      )}
    </main>
  );
}
