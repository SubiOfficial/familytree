import { Fragment, useEffect, useRef, useState } from 'react';
import Person from './Person.jsx';
import GenderBadge from './GenderBadge.jsx';
import { HeartIcon } from './Icons.jsx';
import DescDisplay from './DescDisplay.jsx';
import { formatBirthOrder } from '../birthOrder.js';
import { getPersonName } from '../personName.js';
import { translate } from '../language.jsx';

export default function PartnerCard({ node, style, language, onUpdatePerson, onUpdateGender, onDelete, onAddChild, onToggleBranch, onDragStart, onContextMenu, onFocusNode, editingNodeId, onEditDone, onSearchShineComplete }) {
  const text = value => translate(language, value);
  const names = node.people.map(person => getPersonName(person, language))
    .join(language === 'ta' ? ' மற்றும் ' : ' and ');
  const expanded = !node.collapsed;
  const description = typeof node.description === 'object' && node.description
    ? node.description
    : { en: node.description || '', ta: '' };
  const hasDescription = Boolean(description.en || description.ta);
  const peopleRef = useRef(null);
  const [descriptionOpen, setDescriptionOpen] = useState(false);

  useEffect(() => {
    if (node.searchShine || !hasDescription) setDescriptionOpen(false);
  }, [node.searchShine, hasDescription]);

  useEffect(() => {
    if (editingNodeId !== node.id || !peopleRef.current) return;
    const name = peopleRef.current.querySelector('.nm');
    if (name) {
      name.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      onEditDone?.();
    }
  }, [editingNodeId, node.id, onEditDone]);

  const classes = ['unit', 'partner-node'];
  if (node.isRoot) classes.push('root-node');
  if (node.genLabel) classes.push('has-generation');
  if (node.isFocused) classes.push('focused');
  if (node.isBlurred) classes.push('blurred');
  if (node.searchShine) classes.push('search-shine-active', `search-shine-${node.searchShine}`);

  return (
    <article
      className={classes.join(' ')}
      aria-label={`${text('Family tree partner card for')} ${names}`}
      data-id={node.id}
      style={style}
      onContextMenu={(e) => onContextMenu?.(node.id, e)}
      onClick={(e) => { if (!node.isFocused && !e.target.closest('button') && !e.target.closest('.drag-handle') && !e.target.closest('.nm')) onFocusNode?.(node.id); }}
    >
      <GenderBadge gender={node.gender} language={language} />
      <div className="card-topbar">
        <div className="drag-handle" onPointerDown={(e) => onDragStart?.(node.id, e)}>
          <span className="dot" /><span className="dot" />
          <span className="dot" /><span className="dot" />
          <span className="dot" /><span className="dot" />
        </div>
        <button type="button" className="del" aria-label={text('Delete card')} onClick={() => onDelete?.(node.id)}>&times;</button>
      </div>
      {node.isRoot && <span className="root-badge">{text('Root node')}</span>}
      {node.group && <span className="group-badge">{node.group}</span>}
      {node.genLabel && <span className="gen-badge" style={{ '--generation-color': node.genColor }}>{node.genLabel}</span>}
      {Number.isSafeInteger(node.birthOrder) && node.birthOrder > 0 && (
        <span className="birth-order-badge" title={`${text('Birth order')} ${formatBirthOrder(node.birthOrder)}`} aria-label={`${text('Birth order')} ${formatBirthOrder(node.birthOrder)}`}>
          {formatBirthOrder(node.birthOrder)}
        </span>
      )}
      <div className="people paired" ref={peopleRef}>
        {node.people.map((p, i) => (
          <Fragment key={i}>
            {i > 0 && <HeartIcon />}
            <Person
              nodeId={node.id}
              index={i}
              person={p}
              photoLabel={text('Profile photo placeholder')}
              language={language}
              onChange={(np) => onUpdatePerson?.(node.id, i, np)}
              onGenderDetect={i === 0 ? (g) => onUpdateGender?.(node.id, g) : undefined}
            />
          </Fragment>
        ))}
      </div>
      {descriptionOpen && hasDescription && <DescDisplay desc={description} />}
      {node.isFocused && node.group && (
        <div className="card-details">
          {node.group && <span className="detail-tag">{text('Group:')} {node.group}</span>}
        </div>
      )}
      <div className="actions">
        {hasDescription && (
          <button
            type="button"
            className="mini description-toggle"
            aria-expanded={descriptionOpen}
            aria-label={text('Description')}
            onClick={event => {
              event.stopPropagation();
              setDescriptionOpen(open => !open);
            }}
          >
            {text('Description')}
          </button>
        )}
        <button type="button" className="mini" onClick={() => onAddChild?.(node.id)}>+ {text('Child')} ({node.childCount})</button>
        {node.childCount > 0 && (
          <button type="button" className="mini branch-toggle" aria-expanded={expanded} onClick={() => onToggleBranch?.(node.id)}>
            {text(expanded ? 'Collapse' : 'Expand')} ({node.childCount})
          </button>
        )}
      </div>
      {node.searchShine && (
        <span className="search-shine-clip" aria-hidden="true">
          <span
            className={`search-shine-effect search-shine-effect-${node.searchShine}`}
            onAnimationEnd={() => onSearchShineComplete?.(node.id, node.searchShine)}
          />
        </span>
      )}
    </article>
  );
}
