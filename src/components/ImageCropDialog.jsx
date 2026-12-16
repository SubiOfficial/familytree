import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { translate, useLanguage } from '../language.jsx';
import { prepareImage } from '../imageProcessing.js';

const VIEW_SIZE = 280;
const OUTPUT_SIZE = 600;
const MAX_IMAGE_BYTES = 500_000;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the cropped image.'));
    reader.readAsDataURL(blob);
  });
}

export default function ImageCropDialog({ file, onCancel, onSave }) {
  const language = useLanguage();
  const text = value => translate(language, value);
  const [image, setImage] = useState(null);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const imageRef = useRef(null);
  const dragRef = useRef(null);
  const cropSize = Math.min(VIEW_SIZE, window.innerWidth * 0.7);

  useEffect(() => {
    const source = URL.createObjectURL(file);
    const element = new Image();
    let active = true;
    element.onload = () => {
      if (active) {
        setImage({
          source,
          width: element.naturalWidth,
          height: element.naturalHeight,
        });
      }
    };
    element.onerror = () => {
      if (active) setError('Could not read the selected image.');
    };
    element.src = source;
    return () => {
      active = false;
      URL.revokeObjectURL(source);
    };
  }, [file]);

  useEffect(() => {
    const closeOnEscape = event => {
      if (event.key === 'Escape' && !saving) onCancel();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onCancel, saving]);

  const rotatedWidth = image
    ? rotation % 180 === 0 ? image.width : image.height
    : 0;
  const rotatedHeight = image
    ? rotation % 180 === 0 ? image.height : image.width
    : 0;
  const fitScale = image
    ? Math.max(cropSize / rotatedWidth, cropSize / rotatedHeight)
    : 1;
  const maxPanX = Math.max(0, (rotatedWidth * fitScale * zoom - cropSize) / 2);
  const maxPanY = Math.max(0, (rotatedHeight * fitScale * zoom - cropSize) / 2);
  const boundedPan = {
    x: clamp(pan.x, -maxPanX, maxPanX),
    y: clamp(pan.y, -maxPanY, maxPanY),
  };

  const handlePointerDown = event => {
    if (!image || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      pan: boundedPan,
    };
  };

  const handlePointerMove = event => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({
      x: clamp(drag.pan.x + event.clientX - drag.x, -maxPanX, maxPanX),
      y: clamp(drag.pan.y + event.clientY - drag.y, -maxPanY, maxPanY),
    });
  };

  const handleSave = async () => {
    const sourceImage = imageRef.current;
    if (!sourceImage?.naturalWidth || !sourceImage?.naturalHeight || saving) return;
    setSaving(true);
    setError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable in this browser.');

      context.translate(
        OUTPUT_SIZE / 2 + boundedPan.x * OUTPUT_SIZE / cropSize,
        OUTPUT_SIZE / 2 + boundedPan.y * OUTPUT_SIZE / cropSize,
      );
      context.rotate(rotation * Math.PI / 180);
      const scale = Math.max(OUTPUT_SIZE / rotatedWidth, OUTPUT_SIZE / rotatedHeight) * zoom;
      context.scale(scale, scale);
      context.drawImage(
        sourceImage,
        -sourceImage.naturalWidth / 2,
        -sourceImage.naturalHeight / 2,
      );

      let blob = null;
      for (const quality of [0.82, 0.72, 0.62, 0.52]) {
        blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size <= MAX_IMAGE_BYTES) break;
      }
      if (!blob) throw new Error('Could not prepare the cropped image.');
      if (blob.size > MAX_IMAGE_BYTES) {
        throw new Error('The cropped image is too large to save.');
      }
      const [original, cropped] = await Promise.all([
        prepareImage(file, { maxDimension: 2400, maxBytes: 2_000_000, quality: 0.9 }),
        blobToDataUrl(blob),
      ]);
      onSave({ original, cropped });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the cropped image.');
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="photo-crop-overlay"
      onPointerDown={event => {
        if (event.target === event.currentTarget && !saving) onCancel();
      }}
    >
      <section
        className="photo-crop-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-crop-title"
        onPointerDown={event => event.stopPropagation()}
      >
        <h2 id="photo-crop-title">{text('Crop profile photo')}</h2>
        <p className="photo-crop-hint">{text('Drag the image to position it. Use the controls to zoom or rotate.')}</p>
        {image ? (
          <div
            className="photo-crop-viewport"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={event => {
              if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
            }}
            onPointerCancel={() => { dragRef.current = null; }}
          >
            <img
              ref={imageRef}
              src={image.source}
              alt={text('Selected image crop preview')}
              draggable="false"
              style={{
                width: image.width * fitScale * zoom,
                height: image.height * fitScale * zoom,
                left: `calc(50% + ${boundedPan.x}px)`,
                top: `calc(50% + ${boundedPan.y}px)`,
                transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
              }}
            />
          </div>
        ) : (
          <div className="photo-crop-loading" role="status">{text('Loading image…')}</div>
        )}
        <div className="photo-crop-controls">
          <button type="button" onClick={() => setRotation(value => (value + 270) % 360)} disabled={!image || saving}>
            {text('Rotate left')}
          </button>
          <button type="button" onClick={() => setRotation(value => (value + 90) % 360)} disabled={!image || saving}>
            {text('Rotate right')}
          </button>
          <label>
            {text('Zoom')}
            <input
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              disabled={!image || saving}
              onChange={event => setZoom(Number(event.target.value))}
            />
          </label>
        </div>
        {error && <p className="photo-crop-error" role="alert">{text(error)}</p>}
        <div className="photo-crop-actions">
          <button type="button" className="photo-crop-cancel" onClick={onCancel} disabled={saving}>{text('Cancel')}</button>
          <button type="button" className="photo-crop-save" onClick={handleSave} disabled={!image || saving}>
            {saving ? text('Saving…') : text('Save crop')}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
