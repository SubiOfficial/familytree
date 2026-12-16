import { Fragment, useState } from 'react';
import { formatGen } from './GenerationDialog.jsx';
import { getPersonName } from '../personName.js';
import { getGenderLabel } from '../genderLabel.js';
import { translate } from '../language.jsx';

function PersonAvatar({ person, size, language }) {
  const photoLabel = translate(language, 'photo');
  return (
    <span className={`tv-avatar tv-avatar-${size}`}>
      {person?.img
        ? <img src={person.img} alt={getPersonName(person, language) ? `${getPersonName(person, language)} ${photoLabel}` : ''} />
        : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 12a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm0 2c-4.3 0-7.5 2.3-7.5 5.2V21h15v-1.8c0-2.9-3.2-5.2-7.5-5.2Z" />
          </svg>
        )}
    </span>
  );
}

export default function TableView({ nodes, generations, language = 'en' }) {
  const text = value => translate(language, value);
  const [expandedId, setExpandedId] = useState(null);

  const sorted = [...nodes].sort((a, b) => {
    const ga = a.generationId || 0;
    const gb = b.generationId || 0;
    if (ga !== gb) return ga - gb;
    return a.id - b.id;
  });

  return (
    <div className="table-view">
      <table className="tv-table">
        <thead>
          <tr>
            <th>{text('Gen')}</th>
            <th>{text('Name')}</th>
            <th>{text('Partner')}</th>
            <th>{text('Gender')}</th>
            <th>{text('Children')}</th>
            <th>{text('Description')}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map(n => {
            const gen = n.generationId ? generations.find(g => g.id === n.generationId) : null;
            const children = nodes.filter(c => c.parentId === n.id);
            const parent = n.parentId ? nodes.find(p => p.id === n.parentId) : null;
            const isOpen = expandedId === n.id;
            const description = typeof n.description === 'string'
              ? n.description
              : language === 'ta'
                ? n.description?.ta || n.description?.en || ''
                : n.description?.en || n.description?.ta || '';
            const genderLabel = getGenderLabel(n.gender, language);
            const genderDetail = n.gender === 'male'
              ? `♂ ${genderLabel}`
              : n.gender === 'female'
                ? `♀ ${genderLabel}`
                : genderLabel;
            return (
              <Fragment key={n.id}>
                <tr className={isOpen ? 'tv-row-active' : ''} style={{ background: gen?.color ? gen.color + '25' : '' }}>
                  <td><span className="tv-gen" style={{ background: gen?.color || '#eee' }}>{gen ? formatGen(gen.number, gen.format) : '-'}</span></td>
                  <td className="tv-name tv-clickable" onClick={() => setExpandedId(isOpen ? null : n.id)}>
                    <span className="tv-name-content">
                      <PersonAvatar person={n.people[0]} size="row" language={language} />
                      <span className="tv-name-text">{getPersonName(n.people[0], language)}</span>
                      <button
                        type="button"
                        className="tv-toggle"
                        aria-label={`${text(isOpen ? 'Collapse' : 'Expand')} ${text('details for')} ${getPersonName(n.people[0], language) || text('person')}`}
                        aria-expanded={isOpen}
                        onClick={event => {
                          event.stopPropagation();
                          setExpandedId(isOpen ? null : n.id);
                        }}
                      >
                        <svg className={isOpen ? 'tv-toggle-icon expanded' : 'tv-toggle-icon'} viewBox="0 0 16 16" aria-hidden="true">
                          <path d="m4 6 4 4 4-4" />
                        </svg>
                      </button>
                    </span>
                  </td>
                  <td className="tv-partner">{getPersonName(n.people[1], language) || '—'}</td>
                  <td><span className={`tv-gender tv-${n.gender}`}>{language === 'ta' ? genderLabel : n.gender === 'male' ? 'M' : n.gender === 'female' ? 'F' : '—'}</span></td>
                  <td className="tv-center">{children.length || '—'}</td>
                  <td className="tv-desc">{description || '—'}</td>
                </tr>
                {isOpen && (
                  <tr className="tv-detail-row" style={{ background: gen?.color ? gen.color + '15' : '#fafafa' }}>
                    <td colSpan={6}>
                      <div className="tv-detail">
                        <div className="tv-detail-header">
                          <PersonAvatar person={n.people[0]} size="detail" language={language} />
                          <div>
                            <div className="tv-detail-name">{getPersonName(n.people[0], language)}</div>
                            {n.people[1] && <div className="tv-detail-partner">♥ {getPersonName(n.people[1], language)}</div>}
                          </div>
                          {gen && <span className="tv-detail-gen" style={{ background: gen.color }}>{text('Generation')} {formatGen(gen.number, gen.format)}</span>}
                        </div>
                        <div className="tv-detail-grid">
                          <div className="tv-detail-item">
                            <span className="tv-detail-label">{text('Gender')}</span>
                            <span className={`tv-detail-value tv-${n.gender}`}>{genderDetail}</span>
                          </div>
                          <div className="tv-detail-item">
                            <span className="tv-detail-label">{text('Parent')}</span>
                            <span className="tv-detail-value">{parent ? getPersonName(parent.people[0], language) : `— (${text('Root')})`}</span>
                          </div>
                          <div className="tv-detail-item">
                            <span className="tv-detail-label">{text('Type')}</span>
                            <span className="tv-detail-value">{text(n.type === 'partner' ? 'Partner card' : 'Single')}{n.isRoot ? ` (${text('Root')})` : ''}</span>
                          </div>
                          <div className="tv-detail-item">
                            <span className="tv-detail-label">{text('Group')}</span>
                            <span className="tv-detail-value">{n.group || '—'}</span>
                          </div>
                        </div>
                        {description && (
                          <div className="tv-detail-desc">
                            <span className="tv-detail-label">{text('Description')}</span>
                            <p>{description}</p>
                          </div>
                        )}
                        {children.length > 0 && (
                          <div className="tv-detail-children">
                            <span className="tv-detail-label">{text('Children')} ({children.length})</span>
                            <div className="tv-detail-child-list">
                              {children.map(c => (
                                <span key={c.id} className="tv-detail-child-tag" onClick={() => setExpandedId(c.id)}>
                                  {getPersonName(c.people[0], language)}{c.people[1]
                                    ? `${language === 'ta' ? ' மற்றும் ' : ' & '}${getPersonName(c.people[1], language)}`
                                    : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
