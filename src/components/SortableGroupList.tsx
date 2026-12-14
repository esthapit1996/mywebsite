import { useRef, useState, useEffect, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Group } from '../types';

// How long a press must last before the row lifts, and how far it may move before that
// (more movement means the visitor is scrolling, not reordering)
const HOLD_MS = 300;
const HOLD_SLOP_PX = 8;

type Drag = {
  id: number;
  from_index: number;
  to_index: number;
  start_y: number;
  offset_y: number;
  // Row positions measured when the drag started, in page coordinates
  rows: { top: number; height: number }[];
};

// Returns a copy of list with the item at from moved to to
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// The index the dragged row lands on: past every other row whose middle its middle has crossed
function dropIndex(drag: Drag): number {
  const own = drag.rows[drag.from_index];
  const middle = own.top + drag.offset_y + own.height / 2;
  let index = 0;
  drag.rows.forEach((row, i) => {
    if (i !== drag.from_index && row.top + row.height / 2 < middle) index++;
  });
  return index;
}

// How far a row that isn't being dragged moves aside to make room
function shiftFor(i: number, drag: Drag): number {
  const height = drag.rows[drag.from_index].height;
  if (drag.from_index < i && i <= drag.to_index) return -height;
  if (drag.to_index <= i && i < drag.from_index) return height;
  return 0;
}

// The "My Groups" list: tap a group to open it, hold it and drag up or down to reorder.
// Alt + arrow keys move the focused group too. onReorder gets the new order.
export default function SortableGroupList({ groups, onReorder }: { groups: Group[]; onReorder: (next: Group[]) => void }) {
  const { t } = useTranslation();
  const [drag, setDrag] = useState<Drag | null>(null);
  const drag_ref = useRef<Drag | null>(null);
  const hold_timer = useRef<number | null>(null);
  const press = useRef<{ id: number; index: number; y: number; pointer_id: number; el: HTMLLIElement } | null>(null);
  const row_els = useRef<(HTMLLIElement | null)[]>([]);
  // Set when a drag ends, so the click that follows the release doesn't open the group
  const swallow_click = useRef(false);

  const updateDrag = (next: Drag | null) => {
    drag_ref.current = next;
    setDrag(next);
  };

  const clearHold = () => {
    if (hold_timer.current !== null) window.clearTimeout(hold_timer.current);
    hold_timer.current = null;
  };

  // While a row is lifted, a touch must move the row, not scroll the page
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const stopScroll = (e: TouchEvent) => e.preventDefault();
    document.addEventListener('touchmove', stopScroll, { passive: false });
    return () => document.removeEventListener('touchmove', stopScroll);
  }, [dragging]);

  useEffect(() => clearHold, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLLIElement>, id: number, index: number) => {
    if (e.button !== 0 || groups.length < 2) return;
    press.current = { id, index, y: e.pageY, pointer_id: e.pointerId, el: e.currentTarget };
    clearHold();
    hold_timer.current = window.setTimeout(() => {
      const p = press.current;
      if (!p) return;
      const rows = row_els.current.slice(0, groups.length).map(el => {
        const rect = el!.getBoundingClientRect();
        return { top: rect.top + window.scrollY, height: rect.height };
      });
      p.el.setPointerCapture?.(p.pointer_id);
      navigator.vibrate?.(10);
      updateDrag({ id: p.id, from_index: p.index, to_index: p.index, start_y: p.y, offset_y: 0, rows });
    }, HOLD_MS);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLLIElement>) => {
    const current = drag_ref.current;
    if (!current) {
      // Moved before the hold finished: a scroll or a swipe, not a reorder
      if (press.current && Math.abs(e.pageY - press.current.y) > HOLD_SLOP_PX) {
        clearHold();
        press.current = null;
      }
      return;
    }
    const moved = { ...current, offset_y: e.pageY - current.start_y };
    updateDrag({ ...moved, to_index: dropIndex(moved) });
  };

  const endPress = (commit: boolean) => {
    clearHold();
    press.current = null;
    const current = drag_ref.current;
    if (!current) return;
    updateDrag(null);
    // A hold that never moved is just a slow tap: let it open the group. After a real drag,
    // swallow the click that fires right after this pointerup, then reset so a release with no
    // click can't eat the next real tap.
    if (Math.abs(current.offset_y) <= HOLD_SLOP_PX) return;
    swallow_click.current = true;
    window.setTimeout(() => { swallow_click.current = false; }, 0);
    if (commit && current.to_index !== current.from_index) {
      onReorder(moveItem(groups, current.from_index, current.to_index));
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>, index: number) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const to = e.key === 'ArrowUp' ? index - 1 : index + 1;
    if (to < 0 || to >= groups.length) return;
    e.preventDefault();
    onReorder(moveItem(groups, index, to));
    // keep focus on the moved group's link once it re-renders in its new spot
    window.requestAnimationFrame(() => row_els.current[to]?.querySelector('a')?.focus());
  };

  return (
    <ul className="list sortable-list">
      {groups.map((group, index) => {
        const is_dragged = drag?.id === group.id;
        const shift = drag && !is_dragged ? shiftFor(index, drag) : 0;
        const class_names = ['list-item', 'sortable-item', is_dragged ? 'sortable-item-dragging' : ''].join(' ').trim();
        return (
          <li
            key={group.id}
            ref={el => { row_els.current[index] = el; }}
            className={class_names}
            style={{ transform: `translateY(${is_dragged ? drag!.offset_y : shift}px)` }}
            onPointerDown={e => onPointerDown(e, group.id, index)}
            onPointerMove={onPointerMove}
            onPointerUp={() => endPress(true)}
            onPointerCancel={() => endPress(false)}
            onContextMenu={e => e.preventDefault()}
            onKeyDown={e => onKeyDown(e, index)}
          >
            <Link
              to={`/groups/${group.id}`}
              draggable={false}
              onClick={e => {
                if (swallow_click.current) e.preventDefault();
              }}
              style={{ flex: 1, textDecoration: 'none', color: 'inherit', display: 'flex', alignItems: 'center', gap: '12px' }}
            >
              <span style={{ fontSize: '1.5rem' }}>{group.emoji || '💰'}</span>
              <div style={{ flex: 1 }}>
                <div className="list-item-title">{group.name}</div>
                {group.description && (
                  <div className="list-item-subtitle">{group.description}</div>
                )}
              </div>
            </Link>
            {groups.length > 1 && (
              <span className="sortable-grip" title={t('dashboard.reorderHint')} aria-hidden="true">⋮⋮</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
