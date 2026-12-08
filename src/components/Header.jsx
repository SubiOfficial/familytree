import { useState } from 'react';
import MusicControl from './MusicControl.jsx';
import { HeartIcon, MoonIcon, SunIcon, ZoomIcon } from './Icons.jsx';
import FamilyDeityPicker from './FamilyDeityPicker.jsx';

const VIEWS = [
  { key: 'canvas', label: 'Canvas', icon: '⊞' },
  { key: 'table', label: 'Table View', icon: '▦' },
];

export default function Header({ treeName, viewMode, onViewChange, onDeitySelect, theme, onThemeChange, generations, activeGen, onGenFilter, locatorEnabled, onLocatorChange, itemCount, language, onLanguageChange, showZoomControl, zoomPercent, onZoomChange }) {
  const [showModes, setShowModes] = useState(false);
  const [showGens, setShowGens] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [showZoom, setShowZoom] = useState(false);

  return (
    <header className="app-header">
      <h1 className="header-title">
        <HeartIcon />
        <span className="header-title-text">{treeName}</span>
      </h1>
      <div className="header-actions">
        <span className="header-count" aria-label={`${viewMode === 'table' ? 'Rows' : 'Nodes'}: ${itemCount}`}>
          <span>{viewMode === 'table' ? 'Rows' : 'Nodes'}</span>
          <strong>{itemCount}</strong>
        </span>
        <div className="header-dropdown-wrap">
          <button className="header-btn" onClick={() => { setShowGens(g => !g); setShowModes(false); }}>
            {activeGen ? `Gen ${activeGen}` : 'All Gens'}
          </button>
          {showGens && (
            <div className="header-dropdown">
              <button className={`hd-item ${!activeGen ? 'active' : ''}`} onClick={() => { onGenFilter(null); setShowGens(false); }}>All Generations</button>
              {generations.map(g => (
                <button key={g.id} className={`hd-item ${activeGen === g.number ? 'active' : ''}`} onClick={() => { onGenFilter(g.number); setShowGens(false); }}>
                  <span className="hd-dot" style={{ background: g.color }} />
                  Generation {g.number}
                </button>
              ))}
            </div>
          )}
        </div>
        <FamilyDeityPicker onSelect={onDeitySelect} />
        <div className="header-dropdown-wrap">
          <button
            type="button"
            className="header-btn language-picker"
            aria-expanded={showLanguages}
            aria-haspopup="menu"
            onClick={() => {
              setShowLanguages(open => !open);
              setShowZoom(false);
            }}
          >
            Language <span className="language-picker-current">{language === 'ta' ? 'தமிழ்' : 'English'}</span>
          </button>
          {showLanguages && (
            <div className="header-dropdown" role="menu">
              <button type="button" role="menuitem" className={`hd-item ${language === 'ta' ? 'active' : ''}`} onClick={() => { onLanguageChange('ta'); setShowLanguages(false); }}>
                தமிழ்
              </button>
              <button type="button" role="menuitem" className={`hd-item ${language === 'en' ? 'active' : ''}`} onClick={() => { onLanguageChange('en'); setShowLanguages(false); }}>
                English
              </button>
            </div>
          )}
        </div>
        {showZoomControl && (
          <div className="header-dropdown-wrap zoom-control">
            <button
              type="button"
              className="header-btn zoom-trigger"
              aria-expanded={showZoom}
              aria-haspopup="dialog"
              aria-controls="tree-zoom-menu"
              aria-label={`Canvas zoom ${zoomPercent}%`}
              title="Canvas zoom"
              onClick={() => {
                setShowZoom(open => !open);
                setShowModes(false);
                setShowGens(false);
                setShowLanguages(false);
              }}
            >
              <ZoomIcon />
              <span>{zoomPercent}%</span>
            </button>
            {showZoom && (
              <div id="tree-zoom-menu" className="header-dropdown zoom-dropdown" role="dialog" aria-label="Canvas zoom">
                <div className="zoom-menu-heading">
                  <span>Canvas zoom</span>
                  <output htmlFor="tree-zoom-range">{zoomPercent}%</output>
                </div>
                <input
                  id="tree-zoom-range"
                  type="range"
                  min="0"
                  max="200"
                  step="10"
                  value={zoomPercent}
                  aria-label="Canvas zoom percentage"
                  onChange={event => onZoomChange(Number(event.target.value))}
                />
                <div className="zoom-menu-range" aria-hidden="true">
                  <span>0%</span>
                  <span>200%</span>
                </div>
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          className="header-btn locator-toggle"
          role="switch"
          aria-checked={locatorEnabled}
          aria-label={`Off-screen node locator ${locatorEnabled ? 'on' : 'off'}`}
          title={`Off-screen node locator ${locatorEnabled ? 'on' : 'off'}`}
          onClick={() => onLocatorChange(!locatorEnabled)}
        >
          <span className="locator-settings-icon" aria-hidden="true">⚙</span>
          <span>Locator</span>
          <span className="locator-toggle-state">{locatorEnabled ? 'On' : 'Off'}</span>
        </button>
        <MusicControl />
        <button
          className="theme-toggle"
          type="button"
          role="switch"
          aria-checked={theme === 'dark'}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
        >
          <span className="theme-toggle-track" aria-hidden="true">
            <span className="theme-toggle-thumb">{theme === 'dark' ? <MoonIcon /> : <SunIcon />}</span>
          </span>
        </button>
        <div className="header-dropdown-wrap">
          <button className="header-btn" onClick={() => { setShowModes(m => !m); setShowGens(false); }}>
            {VIEWS.find(v => v.key === viewMode)?.icon} Mode
          </button>
          {showModes && (
            <div className="header-dropdown">
              {VIEWS.map(v => (
                <button key={v.key} className={`hd-item ${viewMode === v.key ? 'active' : ''}`} onClick={() => { onViewChange(v.key); setShowModes(false); }}>
                  <span className="hd-icon">{v.icon}</span> {v.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
