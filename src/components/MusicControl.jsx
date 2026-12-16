import { useEffect, useRef, useState } from 'react';
import defaultTreeSong from '../../audios/tree.mp3';
import { translate } from '../language.jsx';

function AddMusicIcon() {
  return (
    <svg className="music-add-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v12" />
      <ellipse cx="6" cy="18" rx="3" ry="2.5" />
      <ellipse cx="18" cy="15" rx="3" ry="2.5" />
      <path d="M18 4v5m-2.5-2.5h5" />
    </svg>
  );
}

export default function MusicControl({ language = 'en' }) {
  const text = value => translate(language, value);
  const [songs, setSongs] = useState([{ name: 'tree.mp3', src: defaultTreeSong }]);
  const [selectedSongIndex, setSelectedSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const controlRef = useRef(null);
  const objectUrlsRef = useRef([]);
  const isPlayingRef = useRef(false);
  const selectedSong = songs[selectedSongIndex] || songs[0];

  useEffect(() => () => {
    objectUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    if (!isPlayingRef.current) return;
    audioRef.current?.play().catch(reportPlaybackError);
  }, [selectedSongIndex]);

  useEffect(() => {
    if (!showOptions) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!controlRef.current?.contains(event.target)) setShowOptions(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowOptions(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showOptions]);

  const reportPlaybackError = (error) => {
    console.error('Unable to play family tree audio:', error);
    isPlayingRef.current = false;
    setIsPlaying(false);
    setPlaybackError(text('Unable to play this audio file.'));
  };

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlayingRef.current) {
      audio.pause();
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }

    isPlayingRef.current = true;
    setIsPlaying(true);
    setPlaybackError('');
    audio.play().catch(reportPlaybackError);
  };

  const handleSongFiles = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const addedSongs = files.map(file => {
      const src = URL.createObjectURL(file);
      objectUrlsRef.current.push(src);
      return { name: file.name, src };
    });

    setSongs(current => [...current, ...addedSongs]);
    setSelectedSongIndex(songs.length);
    setPlaybackError('');
    setShowOptions(false);
    event.target.value = '';
  };

  return (
    <div ref={controlRef} className="header-dropdown-wrap music-control">
      <button
        type="button"
        className="header-btn"
        aria-label={text(isPlaying ? 'Pause family tree music' : 'Play family tree music')}
        aria-pressed={isPlaying}
        title={text(isPlaying ? 'Pause music' : 'Play music')}
        onClick={togglePlayback}
      >
        ♫ {text(isPlaying ? 'On' : 'Off')}
      </button>
      <button
        type="button"
        className="header-btn music-add-trigger"
        onClick={() => fileInputRef.current?.click()}
      >
        <AddMusicIcon />
        <span>{text('Add Song')}</span>
      </button>
      <button
        type="button"
        className="header-btn music-options-btn"
        aria-label={text('Music options')}
        aria-expanded={showOptions}
        onClick={() => setShowOptions(open => !open)}
      >
        ▾
      </button>
      {showOptions && (
        <div className="header-dropdown music-dropdown">
          <div className="music-song-list">
            {songs.map((song, index) => (
              <button
                type="button"
                key={`${song.name}-${index}`}
                className={`hd-item music-song-item ${selectedSongIndex === index ? 'active' : ''}`}
                title={song.name}
                onClick={() => {
                  setSelectedSongIndex(index);
                  setPlaybackError('');
                  setShowOptions(false);
                }}
              >
                {song.name}
              </button>
            ))}
          </div>
          {playbackError && <p className="music-error" role="alert">{playbackError}</p>}
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        hidden
        onChange={handleSongFiles}
      />
      <audio ref={audioRef} src={selectedSong.src} loop preload="none" />
    </div>
  );
}
