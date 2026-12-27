/** Explore (home), Apps gallery, Library, and the "coming" placeholder. */
import { useState } from 'react';
import type { Take } from '../api';
import { APPS, APP_CATS, RECIPES, badgeLabel, presetById, recipeUrl, type AppDef } from '../catalog';
import { linkProps, setParams, useRoute } from '../router';
import { isImage, isModel, settingsOf, useStore, inFeed } from '../store';
import { RoomLight } from '../room';
import { Clip, Icon, MediaCard, presetClip } from '../ui';
import Viewer, { animate, recreate, remove } from '../Viewer';

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="search-field">
      <Icon name="search" size={14} />
      <input type="search" className="field" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Cover art for an app: a curated rendered clip, so a fresh install never shows an empty card. */
function AppArt({ app }: { app: AppDef }) {
  return <Clip src={app.clip ?? presetClip(app.cover)} />;
}

/** The toolbox by stage of the work; Create and Finish share a column so the three come out even. */
const TOOL_COLUMNS: AppDef['cat'][][] = [['create', 'finish'], ['direct'], ['transform']];

export function Explore() {
  const hero = ['stage', 'director', 'mirror', 'effects', 'video'].map((id) => APPS.find((a) => a.id === id)!);
  const recent = useStore((s) => s.takes.filter((t) => inFeed(t) && t.status === 'done').slice(0, 8));
  const [viewing, setViewing] = useState<number | null>(null);
  const step = (dir: 1 | -1) => {
    const i = recent.findIndex((t) => t.id === viewing);
    const n = recent[(i + dir + recent.length) % recent.length];
    if (n) setViewing(n.id);
  };
  return (
    <div className="page-scroll" style={{ position: 'relative' }}>
      <RoomLight src={hero[0].clip ?? presetClip(hero[0].cover)} video />
      <div className="page-pad">
        <div className="carousel">
          {hero.map((a) => (
            <a key={a.id} className="hero-card" {...linkProps(a.route)}>
              <AppArt app={a} />
              <div className="txt">
                {a.badge && <span className="badge" style={{ marginBottom: 10, display: 'inline-block' }}>{badgeLabel(a.badge)}</span>}
                <div className="display">{a.name}</div>
                <div className="dim" style={{ marginTop: 6 }}>{a.blurb}</div>
              </div>
            </a>
          ))}
        </div>

        <div className="section-head"><h2 className="display">Tools</h2><a className="dim" {...linkProps('/apps')}>All apps <Icon name="chev" size={12} /></a></div>
        <div className="toolbox">
          {TOOL_COLUMNS.map((cats) => (
            <div key={cats[0]}>
              {cats.map((c) => (
                <section key={c} className="tool-group">
                  <h3 className="label">{APP_CATS.find((x) => x.id === c)!.label}</h3>
                  {APPS.filter((a) => a.cat === c).map((a) => (
                    <a key={a.id} className="tool-row" {...linkProps(a.route)}>
                      <span className="ico"><Icon name={a.icon} /></span>
                      <span><b>{a.name}</b><span className="dim">{a.blurb}</span></span>
                    </a>
                  ))}
                </section>
              ))}
            </div>
          ))}
        </div>

        <div className="section-head"><h2 className="display">Start from a recipe</h2><span className="dim">One click loads the setup. Change anything.</span></div>
        <div className="recipe-grid">
          {RECIPES.map((r) => (
            <a key={r.id} className="preset-card" {...linkProps(recipeUrl(r))} title={r.prompt}>
              <Clip src={presetClip(r.preset)} />
              <span className="cat badge">{presetById(r.preset).name}</span>
              <span className="name">{r.name}<div className="dim" style={{ font: '550 12px/1.3 var(--font-ui)', fontVariationSettings: "'wdth' 100", textTransform: 'none', marginTop: 8 }}>Recreate this shot</div></span>
            </a>
          ))}
        </div>

        {recent.length > 0 && <>
          <div className="section-head"><h2 className="display">Recent</h2><a className="dim" {...linkProps('/library')}>Library <Icon name="chev" size={12} /></a></div>
          <div className="grid dense">
            {recent.map((t) => <MediaCard key={t.id} take={t} onOpen={() => setViewing(t.id)} />)}
          </div>
        </>}

        <div className="section-head"><h2 className="display">Why it is open</h2></div>
        <div className="tiles">
          <div className="tile"><span className="ico"><Icon name="cpu" /></span><span><b>Your GPU, your files</b><div className="dim" style={{ fontSize: 12.5, marginTop: 3 }}>Renders run on your machine through ComfyUI. Outputs land in your folders.</div></span></div>
          <div className="tile"><span className="ico"><Icon name="bolt" /></span><span><b>No credits</b><div className="dim" style={{ fontSize: 12.5, marginTop: 3 }}>The only meter is your VRAM. Render as many takes as you like.</div></span></div>
          <div className="tile"><span className="ico"><Icon name="grid" /></span><span><b>Fork every app</b><div className="dim" style={{ fontSize: 12.5, marginTop: 3 }}>Each app is a plain ComfyUI workflow plus a screen. Change either.</div></span></div>
        </div>
      </div>
      {viewing !== null && <Viewer takeId={viewing} onClose={() => setViewing(null)} onStep={step} />}
    </div>
  );
}

export function Apps() {
  const { params } = useRoute();
  const cat = params.get('cat') || 'all';
  const [q, setQ] = useState('');
  const list = APPS.filter((a) => (cat === 'all' || a.cat === cat) && (!q || `${a.name} ${a.blurb}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="page-scroll">
      <div className="page-pad">
        <h1 className="display" style={{ fontSize: 'clamp(48px,6vw,88px)', margin: '8px 0 0' }}>Every tool. <span className="hl">Open.</span></h1>
        <p className="dim" style={{ marginTop: 10 }}>Each app is a ComfyUI workflow with a screen on top. All of them run on open weights.</p>
        <div className="picker-top" style={{ margin: '22px 0 18px' }}>
          <SearchField value={q} onChange={setQ} placeholder="Search apps" />
          {APP_CATS.map((c) => <button key={c.id} type="button" className={`pill ${cat === c.id ? 'active' : ''}`} onClick={() => setParams({ cat: c.id === 'all' ? null : c.id })}>{c.label}</button>)}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
          {list.map((a) => (
            <div key={a.id} className="app-card">
              <a className="media" {...linkProps(a.route)}>
                <AppArt app={a} />
                {a.badge && <span className="badge" style={{ position: 'absolute', top: 10, left: 10, zIndex: 2 }}>{badgeLabel(a.badge)}</span>}
                <span className="name display">{a.name}</span>
              </a>
              <div className="body">
                <p>{a.blurb}</p>
                <a className="btn sm try" {...linkProps(a.route)}>Open {a.name}</a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Every word appears in the prompt, the file name, the app or the model. */
function matches(t: Take, words: string[]): boolean {
  const s = settingsOf(t);
  const text = [s.userPrompt, s.prompt, t.shot_name, s.app, s.model, s.videoModel, s.preset, s.styleName, s.effect, (t.output_path ?? '').split(/[\\/]/).pop()]
    .filter(Boolean).join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
}

export function Library() {
  const { params } = useRoute();
  const filter = params.get('filter') || 'all';
  const q = params.get('q') ?? '';
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const all = useStore((s) => s.takes.filter(inFeed));
  const takes = all.filter((t) =>
    filter === 'image' ? isImage(t) : filter === 'video' ? !isImage(t) && !isModel(t) : filter === '3d' ? isModel(t) : filter === 'favorites' ? !!t.starred : true)
    .filter((t) => !words.length || matches(t, words));
  const done = takes.filter((t) => t.status === 'done');
  const [viewing, setViewing] = useState<number | null>(null);
  const step = (dir: 1 | -1) => {
    const i = done.findIndex((t) => t.id === viewing);
    const n = done[(i + dir + done.length) % done.length];
    if (n) setViewing(n.id);
  };
  return (
    <div className="page-scroll">
      <div className="page-pad" style={{ maxWidth: 1600 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
          <h1 className="display" style={{ fontSize: 40, margin: '0 14px 0 0' }}>Library</h1>
          {['all', 'image', 'video', '3d', 'favorites'].map((f) => (
            <button key={f} type="button" className={`pill ${filter === f ? 'active' : ''}`} onClick={() => setParams({ filter: f === 'all' ? null : f })}>
              {f === '3d' ? '3D' : f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
          <SearchField value={q} onChange={(v) => setParams({ q: v || null })} placeholder="Search prompts" />
          <span className="dim" style={{ marginLeft: 'auto' }}>{done.length} {done.length === 1 ? 'take' : 'takes'} · saved to your output folder</span>
        </div>
        {takes.length === 0 ? (
          <div className="empty">
            {all.length === 0 ? <div>Nothing here yet. Everything you make is saved here automatically.<br /><a className="btn" style={{ marginTop: 16 }} {...linkProps('/image')}>Make an image</a></div>
              : <div>No takes match{q ? <> "{q}"</> : ' this filter'}.<br /><button type="button" className="btn" style={{ marginTop: 16 }} onClick={() => setParams({ q: null, filter: null })}>Show everything</button></div>}
          </div>
        ) : (
          <div className="grid dense">
            {takes.map((t) => (
              <MediaCard key={t.id} take={t} onOpen={() => setViewing(t.id)} actions={<>
                {isImage(t) && t.status === 'done' && <button type="button" className="icon-btn" title="Animate" onClick={() => void animate(t)}><Icon name="video" size={14} /></button>}
                <button type="button" className="icon-btn" title="Recreate" onClick={() => void recreate(t)}><Icon name="redo" size={14} /></button>
                <button type="button" className="icon-btn" title="Delete" onClick={() => void remove(t)}><Icon name="trash" size={14} /></button>
              </>} />
            ))}
          </div>
        )}
      </div>
      {viewing !== null && <Viewer takeId={viewing} onClose={() => setViewing(null)} onStep={step} />}
    </div>
  );
}

export function Soon({ appId }: { appId: string }) {
  const a = APPS.find((x) => x.id === appId)!;
  return (
    <div className="page-scroll">
      <div className="hero-empty">
        <div className="label" style={{ marginBottom: 14 }}>In the workshop</div>
        <div className="display" style={{ fontSize: 'clamp(40px,6vw,80px)' }}>{a.name}</div>
        <p className="dim" style={{ maxWidth: 520, margin: '16px auto 0' }}>{a.blurb}</p>
        <a className="btn" style={{ marginTop: 22 }} {...linkProps('/apps')}>Back to apps</a>
      </div>
    </div>
  );
}
