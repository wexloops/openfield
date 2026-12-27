/** Ctrl+K (Cmd+K): jump to any page, app, recipe, effect or motion preset, or search the Library. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { APPS, APP_CATS, PRESETS, RECIPES, recipeUrl } from './catalog';
import { EFFECTS } from './effects';
import { navigate } from './router';
import { Icon } from './ui';

interface Item { key: string; group: string; name: string; note: string; icon: string; to: string; words: string }

const cat = (id: string) => APP_CATS.find((c) => c.id === id)?.label ?? '';
const ITEMS: Item[] = [
  ...APPS.map((a) => ({ key: `app-${a.id}`, group: 'Tools', name: a.name, note: cat(a.cat), icon: a.icon, to: a.route, words: a.blurb })),
  { key: 'explore', group: 'Pages', name: 'Explore', note: 'Home', icon: 'grid', to: '/', words: 'home start' },
  { key: 'apps', group: 'Pages', name: 'All apps', note: 'Gallery', icon: 'grid', to: '/apps', words: 'tools gallery' },
  { key: 'library', group: 'Pages', name: 'Library', note: 'Your takes', icon: 'image', to: '/library', words: 'history takes assets' },
  { key: 'favorites', group: 'Pages', name: 'Favorites', note: 'Library', icon: 'heart', to: '/library?filter=favorites', words: 'starred library' },
  { key: 'setup', group: 'Pages', name: 'Setup', note: 'Engine and models', icon: 'cpu', to: '/setup', words: 'models engine gpu render size settings comfyui' },
  ...RECIPES.map((r) => ({ key: `recipe-${r.id}`, group: 'Recipes', name: r.name, note: 'Recipe', icon: 'wand', to: recipeUrl(r), words: r.prompt })),
  ...EFFECTS.map((e) => ({ key: `fx-${e.id}`, group: 'Effects', name: e.name, note: 'Effect', icon: 'sparkle', to: `/effects?effect=${e.id}`, words: 'effect' })),
  ...PRESETS.filter((p) => p.id !== 'free').map((p) => ({ key: `preset-${p.id}`, group: 'Motion presets', name: p.name, note: 'Motion preset', icon: 'video', to: `/video?preset=${p.id}`, words: 'camera move motion preset' })),
];

/** 0 = no match. A name that starts with the text beats a word start, then anywhere in the name, then the description. */
function score(it: Item, q: string): number {
  const name = it.name.toLowerCase();
  if (name.startsWith(q)) return 4;
  if (name.split(/[\s-]+/).some((w) => w.startsWith(q))) return 3;
  if (name.includes(q)) return 2;
  return q.split(/\s+/).every((w) => `${name} ${it.words}`.toLowerCase().includes(w)) ? 1 : 0;
}

export const openPalette = () => window.dispatchEvent(new Event('openfield:palette'));

export function Palette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        setOpen((o) => !o);
      }
    };
    const show = () => setOpen(true);
    // capture: a page's own single-key shortcuts must not also see it
    window.addEventListener('keydown', key, true);
    window.addEventListener('openfield:palette', show);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('openfield:palette', show); };
  }, []);
  return open ? <Dialog onClose={() => setOpen(false)} /> : null;
}

function Dialog({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  // hand the keyboard back to where it was (read while rendering: autoFocus has moved it by the time effects run)
  const [before] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => () => { if (before?.isConnected) before.focus(); }, [before]);

  const items = useMemo(() => {
    const text = q.trim().toLowerCase();
    if (!text) return ITEMS.filter((i) => i.group === 'Tools' || i.group === 'Pages');
    const hits = ITEMS.map((it) => ({ it, s: score(it, text) })).filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s).slice(0, 14).map((x) => x.it);
    return [...hits, { key: 'search', group: 'Library', name: `Search the Library for "${q.trim()}"`, note: '', icon: 'search', to: `/library?q=${encodeURIComponent(q.trim())}`, words: '' }];
  }, [q]);

  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at, items]);

  const go = (it: Item | undefined) => { if (it) { onClose(); navigate(it.to); } };
  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // the viewer and Stage listen for arrows and Escape too
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + items.length) % items.length); }
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); go(items[at]); }
    else if (e.key === 'Tab') e.preventDefault();
  };

  return (
    <div className="palette-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Go to" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Icon name="search" size={17} />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder="Go to a tool, preset, effect or recipe"
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={items[at] ? `palette-${items[at].key}` : undefined} spellCheck={false} />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" id="palette-list" role="listbox" ref={list}>
          {items.map((it, i) => (
            <div key={it.key}>
              {!q.trim() && it.group !== items[i - 1]?.group && <div className="label palette-group">{it.group}</div>}
              <button type="button" tabIndex={-1} id={`palette-${it.key}`} role="option" aria-selected={i === at} className="palette-item"
                onMouseMove={() => { if (at !== i) setAt(i); }} onClick={() => go(it)}>
                <span className="ico"><Icon name={it.icon} size={15} /></span><span className="palette-name">{it.name}</span><small>{it.note}</small>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
