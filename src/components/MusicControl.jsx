import { useEffect, useRef, useState } from 'react';
import defaultTreeSong from '../../audios/tree.mp3';

export default function MusicControl() {
  const [songs, setSongs] = useState([{ name: 'tree.mp3', src: defaultTreeSong }]);
  const [selectedSongIndex, setSelectedSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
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

  const reportPlaybackError = (error) => {
    console.error('Unable to play family tree audio:', error);
    isPlayingRef.current = false;
    setIsPlaying(false);
    setPlaybackError('Unable to play this audio file.');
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
    event.target.value = '';
  };

  return (
    <div className="header-dropdown-wrap music-control">
      <button
        type="button"
        className="header-btn"
        aria-label={isPlaying ? 'Pause family tree music' : 'Play family tree music'}
        aria-pressed={isPlaying}
        title={isPlaying ? 'Pause music' : 'Play music'}
        onClick={togglePlayback}
      >
        ♫ {isPlaying ? 'On' : 'Off'}
      </button>
      <button
        type="button"
        className="header-btn music-options-btn"
        aria-label="Music options"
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
                }}
              >
                {song.name}
              </button>
            ))}
          </div>
          {playbackError && <p className="music-error" role="alert">{playbackError}</p>}
          <button
            type="button"
            className="hd-item music-add-songs"
            onClick={() => fileInputRef.current?.click()}
          >
            + Add songs
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            hidden
            onChange={handleSongFiles}
          />
        </div>
      )}
      <audio ref={audioRef} src={selectedSong.src} loop preload="none" />
    </div>
  );
}
