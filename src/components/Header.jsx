import { useEffect, useRef, useState } from 'react';
import MusicControl from './MusicControl.jsx';
import {
  CanvasIcon,
  GenerationsIcon,
  HeartIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  TableViewIcon,
  ZoomIcon,
} from './Icons.jsx';
import FamilyDeityPicker from './FamilyDeityPicker.jsx';
import { getPersonName } from '../personName.js';
import { translate } from '../language.jsx';

const VIEWS = [
  { key: 'canvas', label: 'Canvas', icon: CanvasIcon },
  { key: 'table', label: 'Table View', icon: TableViewIcon },
];

function highlightMatch(text, query) {
  const lowerText = text.toLocaleLowerCase();
  const lowerQuery = query.toLocaleLowerCase();
  const parts = [];
  let start = 0;
  let matchAt = lowerText.indexOf(lowerQuery);
  while (matchAt !== -1) {
    if (matchAt > start) parts.push(text.slice(start, matchAt));
    parts.push(<mark key={matchAt}>{text.slice(matchAt, matchAt + query.length)}</mark>);
    start = matchAt + query.length;
    matchAt = lowerText.indexOf(lowerQuery, start);
  }
  if (start < text.length) parts.push(text.slice(start));
  return parts;
}

export default function Header({ treeName, viewMode, onViewChange, onDeitySelect, theme, onThemeChange, generations, activeGen, onGenFilter, locatorEnabled, onLocatorChange, itemCount, language, onLanguageChange, showZoomControl, zoomPercent, zoomLabel = 'Canvas zoom', zoomMin = 0, onZoomChange, nodes, onSearchSelect }) {
  const text = value => translate(language, value);
  const ActiveViewIcon = VIEWS.find(view => view.key === viewMode)?.icon || CanvasIcon;
  const [showModes, setShowModes] = useState(false);
  const [showGens, setShowGens] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [showZoom, setShowZoom] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const headerRef = useRef(null);
  const searchInputRef = useRef(null);
  const hasOpenMenu = showModes || showGens || showLanguages || showZoom || showSearch;

  useEffect(() => {
    if (!hasOpenMenu) return undefined;
    const closeOnOutsideClick = event => {
      const currentPopup = headerRef.current?.querySelector('.header-menu-popup');
      const currentWrap = currentPopup?.closest('.header-dropdown-wrap');
      if (!currentWrap?.contains(event.target)) {
        setShowModes(false);
        setShowGens(false);
        setShowLanguages(false);
        setShowZoom(false);
        setShowSearch(false);
      }
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setShowModes(false);
        setShowGens(false);
        setShowLanguages(false);
        setShowZoom(false);
        setShowSearch(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [hasOpenMenu]);

  const searchResults = searchQuery.trim()
    ? nodes.map(node => {
        const label = node.people.map(person => getPersonName(person, language) || text('Unknown'))
          .join(language === 'ta' ? ' மற்றும் ' : ' & ');
        const searchText = node.people.flatMap(person => [
          person.name,
          person.nameTa,
          getPersonName(person, language),
        ]).filter(Boolean).join(' ');
        return {
          id: node.id,
          label,
          searchText,
          image: node.people.find(person => person.img)?.img || '',
        };
      }).filter(item => item.searchText.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()))
      .slice(0, 8)
    : [];
  const selectSearchResult = item => {
    onSearchSelect(item.id);
    setSearchQuery(item.label);
    setShowSearch(false);
  };
  const fillSearchResult = item => {
    setSearchQuery(item.label);
    setActiveSearchIndex(0);
    searchInputRef.current?.focus();
  };

  return (
    <header className="app-header">
      <h1 className="header-title">
        <HeartIcon />
        <span className="header-title-text">{treeName}</span>
      </h1>
      <div className="header-actions" ref={headerRef}>
        <span className="header-btn header-count" aria-label={`${text(viewMode === 'table' ? 'Rows' : 'Nodes')}: ${itemCount}`}>
          <span>{text(viewMode === 'table' ? 'Rows' : 'Nodes')}</span>
          <strong>{itemCount}</strong>
        </span>
        <div className="header-dropdown-wrap search-control">
          <button
            type="button"
            className="header-btn search-trigger"
            aria-label={text('Search family tree')}
            aria-expanded={showSearch}
            aria-haspopup="dialog"
            title={text('Search family tree')}
            onClick={() => {
              const nextOpen = !showSearch;
              setShowSearch(nextOpen);
              setShowModes(false);
              setShowGens(false);
              setShowLanguages(false);
              setShowZoom(false);
              if (nextOpen) requestAnimationFrame(() => searchInputRef.current?.focus());
            }}
          >
            <SearchIcon />
          </button>
          {showSearch && (
            <div className="header-dropdown search-dropdown header-menu-popup" role="dialog" aria-label={text('Search family tree')}>
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                placeholder={text('Search names...')}
                aria-label={text('Search family members')}
                aria-controls="family-search-results"
                onChange={event => {
                  setSearchQuery(event.target.value);
                  setActiveSearchIndex(0);
                }}
                onKeyDown={event => {
                  if (event.key === 'ArrowDown' && searchResults.length) {
                    event.preventDefault();
                    setActiveSearchIndex(index => (index + 1) % searchResults.length);
                  } else if (event.key === 'ArrowUp' && searchResults.length) {
                    event.preventDefault();
                    setActiveSearchIndex(index => (index - 1 + searchResults.length) % searchResults.length);
                  } else if (event.key === 'Enter' && searchResults.length) {
                    event.preventDefault();
                    selectSearchResult(searchResults[activeSearchIndex] || searchResults[0]);
                  }
                }}
              />
              {searchQuery.trim() && (
                <div id="family-search-results" className="search-results">
                  {searchResults.length ? searchResults.map((item, index) => (
                    <div className={`search-result-row ${activeSearchIndex === index ? 'selected' : ''}`} key={item.id}>
                      <button
                        type="button"
                        className="search-result-option"
                        onClick={() => selectSearchResult(item)}
                      >
                        {item.image
                          ? <img className="search-result-avatar" src={item.image} alt="" />
                          : <span className="search-result-avatar search-result-avatar-fallback" aria-hidden="true">
                              {item.label.trim().charAt(0).toLocaleUpperCase()}
                            </span>}
                        <span className="search-result-label">
                          {item.label.split(/(&)/g).map((part, partIndex) => (
                            part === '&'
                              ? <span key={partIndex}> {part} </span>
                              : <span key={partIndex}>{highlightMatch(part, searchQuery.trim())}</span>
                          ))}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="search-result-fill"
                        aria-label={`${text('Fill search with')} ${item.label}`}
                        title={text('Fill search')}
                        onClick={() => fillSearchResult(item)}
                      >
                        →
                      </button>
                    </div>
                  )) : <p className="search-no-results">{text('No matching family members')}</p>}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="header-dropdown-wrap">
          <button className="header-btn" onClick={() => { setShowGens(g => !g); setShowModes(false); }}>
            <GenerationsIcon />
            {activeGen ? `${text('Gen')} ${activeGen}` : text('All Gens')}
          </button>
          {showGens && (
            <div className="header-dropdown header-menu-popup">
              <button className={`hd-item ${!activeGen ? 'active' : ''}`} onClick={() => { onGenFilter(null); setShowGens(false); }}>{text('All Generations')}</button>
              {generations.map(g => (
                <button key={g.id} className={`hd-item ${activeGen === g.number ? 'active' : ''}`} onClick={() => { onGenFilter(g.number); setShowGens(false); }}>
                  <span className="hd-dot" style={{ background: g.color }} />
                  {text('Generation')} {g.number}
                </button>
              ))}
            </div>
          )}
        </div>
        <FamilyDeityPicker onSelect={onDeitySelect} language={language} />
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
            {text('Language')} <span className="language-picker-current">{language === 'ta' ? 'தமிழ்' : text('English')}</span>
          </button>
          {showLanguages && (
            <div className="header-dropdown header-menu-popup" role="menu">
              <button type="button" role="menuitem" className={`hd-item ${language === 'ta' ? 'active' : ''}`} onClick={() => { onLanguageChange('ta'); setShowLanguages(false); }}>
                தமிழ்
              </button>
              <button type="button" role="menuitem" className={`hd-item ${language === 'en' ? 'active' : ''}`} onClick={() => { onLanguageChange('en'); setShowLanguages(false); }}>
                {text('English')}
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
              aria-label={`${zoomLabel} ${zoomPercent}%`}
              title={zoomLabel}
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
              <div id="tree-zoom-menu" className="header-dropdown zoom-dropdown header-menu-popup" role="dialog" aria-label={zoomLabel}>
                <div className="zoom-menu-heading">
                  <span>{zoomLabel}</span>
                  <output htmlFor="tree-zoom-range">{zoomPercent}%</output>
                </div>
                <input
                  id="tree-zoom-range"
                  type="range"
                  min={zoomMin}
                  max="200"
                  step="10"
                  value={zoomPercent}
                  aria-label={`${zoomLabel} percentage`}
                  onChange={event => onZoomChange(Number(event.target.value))}
                />
                <div className="zoom-menu-range" aria-hidden="true">
                  <span>{zoomMin}%</span>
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
          aria-label={`${text('Off-screen node locator')} ${text(locatorEnabled ? 'On' : 'Off')}`}
          title={`${text('Off-screen node locator')} ${text(locatorEnabled ? 'On' : 'Off')}`}
          onClick={() => onLocatorChange(!locatorEnabled)}
        >
          <span className="locator-settings-icon" aria-hidden="true">⚙</span>
          <span>{text('Locator')}</span>
          <span className="locator-toggle-state">{text(locatorEnabled ? 'On' : 'Off')}</span>
        </button>
        <MusicControl language={language} />
        <button
          className="theme-toggle"
          type="button"
          role="switch"
          aria-checked={theme === 'dark'}
          aria-label={`${text('Switch to')} ${text(theme === 'dark' ? 'light' : 'dark')} ${text('mode')}`}
          title={`${text('Switch to')} ${text(theme === 'dark' ? 'light' : 'dark')} ${text('mode')}`}
          onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
        >
          <span className="theme-toggle-track" aria-hidden="true">
            <span className="theme-toggle-thumb">{theme === 'dark' ? <MoonIcon /> : <SunIcon />}</span>
          </span>
        </button>
        <div className="header-dropdown-wrap">
          <button className="header-btn" onClick={() => { setShowModes(m => !m); setShowGens(false); }}>
            <ActiveViewIcon /> {text('Mode')}
          </button>
          {showModes && (
            <div className="header-dropdown header-menu-popup">
              {VIEWS.map(v => (
                <button key={v.key} className={`hd-item ${viewMode === v.key ? 'active' : ''}`} onClick={() => { onViewChange(v.key); setShowModes(false); }}>
                  <span className="hd-icon"><v.icon /></span> {text(v.label)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
