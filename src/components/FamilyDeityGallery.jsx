import { useEffect, useRef, useState } from 'react';
import { getFamilyDeityMapUrl, isGoogleMapsUrl } from '../familyDeityLocation.js';
import { prepareImage } from '../imageProcessing.js';
import { openFilePicker } from '../filePicker.js';
import DeleteConfirmDialog from './DeleteConfirmDialog.jsx';
import { translate, useLanguage } from '../language.jsx';

const MAX_TILE_ZOOM = 180;
const DEITY_SUBTITLES = {
  'கொன்றையாண்டி அய்யனார்': 'மறவன் குளம் (ஸ்ரீவில்லிபுத்தூர்)',
  'கருப்பஞானியர்': 'பொன்னப்ப ஞானியர் (ராஜபாளையம்)',
};
const COMMON_IMAGE_RATIOS = [
  [1, 1, '1:1'],
  [4, 3, '4:3'],
  [3, 2, '3:2'],
  [16, 9, '16:9'],
  [3, 4, '3:4'],
  [2, 3, '2:3'],
  [9, 16, '9:16'],
];

function getImageRatio(width, height) {
  if (!width || !height) return null;
  const ratio = width / height;
  const closest = COMMON_IMAGE_RATIOS.reduce((best, candidate) =>
    Math.abs(ratio - candidate[0] / candidate[1]) < Math.abs(ratio - best[0] / best[1])
      ? candidate
      : best
  );
  const commonRatio = closest[0] / closest[1];
  return {
    cssValue: `${width} / ${height}`,
    label: Math.abs(ratio - commonRatio) < 0.025 ? closest[2] : `${ratio.toFixed(2)}:1`,
  };
}

function newImageId() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function readApiResponse(response, fallbackMessage) {
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || `${fallbackMessage} (${response.status}).`);
  }
  return result;
}

function FamilyDeityDialog({ title, children, error, onClose, onSubmit, submitLabel, submitDisabled }) {
  const language = useLanguage();
  const text = value => translate(language, value);
  return (
    <div
      className="family-deity-dialog-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="family-deity-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="family-deity-dialog-title"
        onMouseDown={event => event.stopPropagation()}
      >
        <h3 id="family-deity-dialog-title">{title}</h3>
        <form onSubmit={event => { event.preventDefault(); if (!submitDisabled) onSubmit(); }}>
          {children}
          {error && <p className="family-deity-dialog-error" role="alert">{text(error)}</p>}
          <div className="family-deity-dialog-actions">
            <button type="button" className="family-deity-dialog-cancel" onClick={onClose}>{text('Cancel')}</button>
            <button type="submit" className="family-deity-dialog-submit" disabled={submitDisabled}>
              {text(submitLabel)}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function FamilyDeityGallery({ deity, onBack }) {
  const language = useLanguage();
  const text = value => translate(language, value);
  const [images, setImages] = useState([]);
  const [imageRatios, setImageRatios] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(MAX_TILE_ZOOM);
  const [openImageMenuId, setOpenImageMenuId] = useState(null);
  const [locationDraft, setLocationDraft] = useState(null);
  const [pendingDeleteImage, setPendingDeleteImage] = useState(null);
  const [pendingRemoveLocation, setPendingRemoveLocation] = useState(null);
  const [viewingImage, setViewingImage] = useState(null);
  const [isSavingLocation, setIsSavingLocation] = useState(false);
  const [isDeletingImage, setIsDeletingImage] = useState(false);
  const [isRemovingLocation, setIsRemovingLocation] = useState(false);
  const fileInputRef = useRef(null);
  const activeDeityRef = useRef(deity);
  activeDeityRef.current = deity;
  const tileSize = Math.round(160 * zoom / 100);
  const subtitle = DEITY_SUBTITLES[deity];

  useEffect(() => {
    let active = true;
    setImages([]);
    setImageRatios({});
    setIsLoading(true);
    setError('');
    setZoom(MAX_TILE_ZOOM);
    setOpenImageMenuId(null);
    setLocationDraft(null);
    setPendingDeleteImage(null);
    setPendingRemoveLocation(null);
    setViewingImage(null);

    fetch('/api/family-deities')
      .then(response => readApiResponse(response, text('Could not load family deity images')))
      .then(data => {
        if (!active) return;
        const savedImages = data.imagesByDeity?.[deity];
        setImages(Array.isArray(savedImages) ? savedImages : []);
      })
      .catch(loadError => {
        console.error('Failed to load family deity images:', loadError);
        if (active) setError(text(loadError.message));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, [deity]);

  useEffect(() => {
    const mobileViewport = window.matchMedia('(max-width: 640px)');
    const resetZoom = () => setZoom(MAX_TILE_ZOOM);
    mobileViewport.addEventListener('change', resetZoom);
    return () => mobileViewport.removeEventListener('change', resetZoom);
  }, []);

  useEffect(() => {
    if (!locationDraft && !pendingDeleteImage && !pendingRemoveLocation && !viewingImage) return undefined;
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setLocationDraft(null);
        setPendingDeleteImage(null);
        setPendingRemoveLocation(null);
        setViewingImage(null);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [locationDraft, pendingDeleteImage, pendingRemoveLocation, viewingImage]);

  useEffect(() => {
    if (!viewingImage) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [viewingImage]);

  useEffect(() => {
    if (!openImageMenuId) return undefined;
    const closeOnOutsideClick = event => {
      if (!event.target.closest('.family-deity-image-menu-wrap')) setOpenImageMenuId(null);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [openImageMenuId]);

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;

    const uploadDeity = deity;
    setIsUploading(true);
    setError('');
    try {
      for (const file of files) {
        const dataUrl = await prepareImage(file);
        const response = await fetch('/api/family-deities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deity: uploadDeity,
            image: { id: newImageId(), name: file.name, dataUrl },
          }),
        });
        const result = await readApiResponse(response, text('Could not save image'));
        if (activeDeityRef.current === uploadDeity) setImages(result.images);
      }
    } catch (uploadError) {
      console.error('Failed to add family deity image:', uploadError);
      if (activeDeityRef.current === uploadDeity) {
        setError(text(uploadError.message || 'Could not add this image.'));
      }
    } finally {
      setIsUploading(false);
    }
  };

  const saveLocation = async () => {
    if (!locationDraft) return;
    const { imageId, name, url } = locationDraft;
    setIsSavingLocation(true);
    setError('');
    try {
      const response = await fetch('/api/family-deities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deity,
          imageId,
          location: { name: name.trim(), url: url.trim() },
        }),
      });
      const result = await readApiResponse(response, text('Could not save location'));
      setImages(result.images);
      setLocationDraft(null);
      setOpenImageMenuId(null);
    } catch (saveError) {
      console.error('Failed to save family deity image location:', saveError);
      setError(text(saveError.message || 'Could not save location.'));
    } finally {
      setIsSavingLocation(false);
    }
  };

  const removeLocation = async (imageId) => {
    setIsRemovingLocation(true);
    setError('');
    try {
      const response = await fetch('/api/family-deities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deity, imageId, location: null }),
      });
      const result = await readApiResponse(response, text('Could not remove location'));
      setImages(result.images);
      setOpenImageMenuId(null);
      return true;
    } catch (removeError) {
      console.error('Failed to remove family deity image location:', removeError);
      setError(text(removeError.message || 'Could not remove location.'));
      return false;
    } finally {
      setIsRemovingLocation(false);
    }
  };

  const confirmRemoveLocation = async () => {
    if (!pendingRemoveLocation) return;
    const removed = await removeLocation(pendingRemoveLocation.id);
    if (removed) setPendingRemoveLocation(null);
  };

  const deleteImage = async () => {
    if (!pendingDeleteImage) return;
    setIsDeletingImage(true);
    setError('');
    try {
      const query = new URLSearchParams({ deity, imageId: pendingDeleteImage.id });
      const response = await fetch(`/api/family-deities?${query}`, { method: 'DELETE' });
      const result = await readApiResponse(response, text('Could not delete image'));
      setImages(result.images);
      setPendingDeleteImage(null);
    } catch (deleteError) {
      console.error('Failed to delete family deity image:', deleteError);
      setError(text(deleteError.message || 'Could not delete image.'));
    } finally {
      setIsDeletingImage(false);
    }
  };

  const openLocationDialog = image => {
    setLocationDraft({
      imageId: image.id,
      name: image.location?.name || '',
      url: getFamilyDeityMapUrl(image.location),
      editingUrl: !getFamilyDeityMapUrl(image.location),
    });
    setOpenImageMenuId(null);
    setError('');
  };

  return (
    <main className="family-deity-gallery-page">
      <div className="family-deity-gallery-heading">
        <button type="button" className="family-deity-back" onClick={onBack}>
          <span aria-hidden="true">←</span> {text('Family Tree')}
        </button>
        <h2>
          <span>{deity}</span>
          {subtitle && <> <strong>{subtitle}</strong></>}
        </h2>
        <label className="family-deity-zoom">
          <span>{text('Tile size')}</span>
          <input
            type="range"
            min="70"
            max={MAX_TILE_ZOOM}
            step="10"
            value={zoom}
            onChange={event => setZoom(Number(event.target.value))}
            aria-label={text('Gallery tile size')}
          />
          <output>{zoom}%</output>
        </label>
      </div>
      {error && <p className="family-deity-gallery-error" role="alert">{error}</p>}
      {isLoading ? (
        <p className="family-deity-gallery-loading" role="status">{text('Loading images…')}</p>
      ) : (
        <div
          className="family-deity-gallery-grid"
          style={{ '--gallery-tile-size': `${tileSize}px` }}
        >
          {images.map(image => {
            const photoRatio = imageRatios[image.id];
            return (
              <figure className={`family-deity-photo-tile ${image.location ? 'has-location' : ''}`} key={image.id}>
                <div
                  className="family-deity-photo"
                  style={photoRatio ? { '--family-deity-photo-ratio': photoRatio.cssValue } : undefined}
                >
                  <img
                    src={image.dataUrl}
                    alt={image.name || deity}
                    title={image.name || deity}
                    onLoad={event => {
                      const ratio = getImageRatio(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
                      if (ratio) setImageRatios(current => ({ ...current, [image.id]: ratio }));
                    }}
                  />
                  {photoRatio && (
                    <span className="family-deity-photo-ratio" title={`${text('Aspect ratio')} ${photoRatio.label}`}>
                      {photoRatio.label}
                    </span>
                  )}
                  <div className="family-deity-image-menu-wrap">
                    <button
                      type="button"
                      className="family-deity-image-menu-trigger"
                      aria-label={`${text('Options for')} ${image.name || text('image')}`}
                      aria-expanded={openImageMenuId === image.id}
                      onClick={() => setOpenImageMenuId(current => current === image.id ? null : image.id)}
                    >
                      <span aria-hidden="true">⋮</span>
                    </button>
                    {openImageMenuId === image.id && (
                      <div className="family-deity-image-menu" role="menu">
                        <button type="button" role="menuitem" onClick={() => openLocationDialog(image)}>
                          {text(image.location ? 'Edit location' : 'Add a location')}
                        </button>
                        {image.location && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setPendingRemoveLocation(image);
                              setOpenImageMenuId(null);
                            }}
                          >
                            {text('Remove location')}
                          </button>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          className="family-deity-image-delete"
                          onClick={() => {
                            setPendingDeleteImage(image);
                            setOpenImageMenuId(null);
                          }}
                        >
                          {text('Delete image')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {image.location && (
                  <figcaption className="family-deity-location">
                    <span className="family-deity-location-name" title={image.location.name}>{image.location.name}</span>
                    <div className="family-deity-location-actions">
                      <a
                        className="family-deity-action family-deity-visit-link"
                        href={getFamilyDeityMapUrl(image.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {text('View Location')}
                      </a>
                      <button
                        type="button"
                        className="family-deity-action family-deity-see-image"
                        onClick={() => setViewingImage(image)}
                      >
                        {text('See Image')}
                      </button>
                      <a
                        className="family-deity-action family-deity-save-image"
                        href={image.dataUrl}
                        download={(image.name || 'family-deity-image').replace(/[\\/:*?"<>|]/g, '_')}
                      >
                        {text('Save Image')}
                      </a>
                    </div>
                  </figcaption>
                )}
              </figure>
            );
          })}
          <button
            type="button"
            className="family-deity-add-tile"
            onClick={() => openFilePicker(fileInputRef.current)}
            disabled={isUploading}
          >
            <span className="family-deity-add-plus" aria-hidden="true">{isUploading ? '…' : '+'}</span>
            <span>{images.length ? text('Add more pics') : `${text('Add pics of')} ${deity}`}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="file-picker-input"
            tabIndex={-1}
            onChange={handleFiles}
          />
        </div>
      )}
      {locationDraft && (
        <FamilyDeityDialog
          title={text(locationDraft.name ? 'Edit image location' : 'Add image location')}
          onClose={() => setLocationDraft(null)}
          onSubmit={saveLocation}
          error={error}
          submitLabel={isSavingLocation ? 'Saving…' : 'Save location'}
          submitDisabled={isSavingLocation || !locationDraft.name.trim() || !isGoogleMapsUrl(locationDraft.url)}
        >
          <div className="family-deity-location-form">
            <label>
              {text('Location name')}
              <input
                autoFocus
                value={locationDraft.name}
                maxLength={150}
                onChange={event => setLocationDraft(current => ({ ...current, name: event.target.value }))}
                placeholder={text('Name shown under the image')}
              />
            </label>
            <div className="family-deity-location-url-field">
              <label className="family-deity-location-label" htmlFor="family-deity-location-url">
                {text('Google Maps link')}
              </label>
              {locationDraft.url && isGoogleMapsUrl(locationDraft.url) && !locationDraft.editingUrl ? (
                <div className="family-deity-location-link-preview">
                  <a
                    className="family-deity-location-view"
                    href={locationDraft.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {text('View Location')}
                  </a>
                  <button
                    type="button"
                    className="family-deity-location-edit-link"
                    onClick={() => setLocationDraft(current => ({ ...current, editingUrl: true }))}
                  >
                    {text('Change link')}
                  </button>
                </div>
              ) : (
                <input
                  id="family-deity-location-url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  value={locationDraft.url}
                  maxLength={2000}
                  onChange={event => {
                    const url = event.target.value;
                    setLocationDraft(current => ({
                      ...current,
                      url,
                      editingUrl: !isGoogleMapsUrl(url),
                    }));
                  }}
                  placeholder={text('Paste a copied Google Maps URL')}
                />
              )}
              {locationDraft.url && !isGoogleMapsUrl(locationDraft.url) && (
                <p className="family-deity-location-url-error" role="alert">
                  {text('Paste a valid Google Maps link, such as a maps.app.goo.gl or google.com/maps URL.')}
                </p>
              )}
            </div>
          </div>
        </FamilyDeityDialog>
      )}
      {pendingDeleteImage && (
        <DeleteConfirmDialog
          title={text('Delete image?')}
          description="This image and its saved location will be permanently removed."
          onClose={() => setPendingDeleteImage(null)}
          onConfirm={deleteImage}
          confirmLabel="Delete image"
          isSubmitting={isDeletingImage}
          error={error}
        />
      )}
      {pendingRemoveLocation && (
        <DeleteConfirmDialog
          title={text('Remove image location?')}
          description="The saved map location will be removed. The image will remain in the gallery."
          onClose={() => setPendingRemoveLocation(null)}
          onConfirm={confirmRemoveLocation}
          confirmLabel="Remove location"
          isSubmitting={isRemovingLocation}
          error={error}
        />
      )}
      {viewingImage && (
        <div
          className="family-deity-image-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`${text('Full-screen image:')} ${viewingImage.name || deity}`}
          onClick={event => {
            if (event.target === event.currentTarget) setViewingImage(null);
          }}
        >
          <button
            type="button"
            className="family-deity-image-viewer-close"
            aria-label={text('Close image viewer')}
            onClick={() => setViewingImage(null)}
          >
            ×
          </button>
          <img src={viewingImage.dataUrl} alt={viewingImage.name || deity} />
        </div>
      )}
    </main>
  );
}
