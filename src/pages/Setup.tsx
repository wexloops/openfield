/** Setup: which model bundles are on disk, and how to get the rest. */
import { useEffect, useState, type ReactNode } from 'react';
import { api, type BundleStatus } from '../api';
import { toast, useStore } from '../store';
import { Icon, RenderTierPicker, VideoDecodePicker } from '../ui';

function Health({ state, name, value, children }: { state: string; name: string; value: string; children?: ReactNode }) {
  return (
    <div className="tile">
      <div className="label"><span className={`dot ${state}`} />{name}</div>
      <b>{value}</b>
      {children}
    </div>
  );
}

/** A command you can copy. */
function Command({ text }: { text: string }) {
  const copy = () => navigator.clipboard.writeText(text).then(() => toast('Copied'), () => toast('Could not copy. Select the text instead.', true));
  return <button type="button" className="command" onClick={() => void copy()} title="Copy"><code>{text}</code><Icon name="copy" size={13} /></button>;
}

export default function Setup() {
  const [bundles, setBundles] = useState<BundleStatus[] | null>(null);
  const [busy, setBusy] = useState(false);
  const st = useStore((s) => s.status);
  const load = async (refresh = false) => {
    setBusy(true);
    try { setBundles((await api.preflight(refresh)).bundles); } catch { setBundles([]); } finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);
  const up = !!st?.up;
  // the engine came up while this page was open: read the models again
  useEffect(() => { if (up && bundles?.length === 0) void load(true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [up]);
  const ready = bundles?.filter((b) => b.ready) ?? [];
  return (
    <div className="page-scroll">
      <div className="page-pad" style={{ maxWidth: 980 }}>
        <h1 className="display" style={{ fontSize: 44, margin: 0 }}>Setup</h1>
        <p className="dim">OpenField runs your local ComfyUI through the Comfy SDK. Weights live in ComfyUI. Anything marked missing is switched off until its files exist.</p>
        <div className="health">
          <Health state={!st ? '' : up ? 'up' : 'down'} name="Engine" value={!st ? 'Checking' : st.target === 'cloud' ? 'Comfy Cloud' : up ? `ComfyUI ${st.version ? `v${st.version}` : ''}` : 'Not running'}>
            {st && !up && (st.canLaunch
              ? <button type="button" className="btn sm accent" onClick={() => { toast('Starting the engine...'); void api.startEngine(); }}>Start engine</button>
              : <span className="dim">Start ComfyUI, then press Re-check.</span>)}
          </Health>
          <Health state={!st ? '' : st.api ? 'up' : 'down'} name="Comfy API v2" value={!st ? 'Checking' : st.api ? 'Answering' : 'Not answering'}>
            {st && !st.api && <span className="dim">{up ? 'Check that comfy-api-proxy is installed.' : 'Comes up with the engine.'}</span>}
          </Health>
          <Health state={st?.gpu ? 'up' : ''} name="GPU" value={st?.gpu?.replace(/^NVIDIA\s+(GeForce\s+)?/, '') ?? 'Unknown'}>
            <span className="dim">{st?.vramTotalGb ? `${(st.vramTotalGb * 1e9 / 2 ** 30).toFixed(0)} GB of memory` : 'Read from the engine once it runs.'}</span>
          </Health>
        </div>

        <div className="settings">
          <div className="setting">
            <div><b>Render size</b><p className="dim">Every video app starts here and keeps its own size chip. Past 720p, use Upscale.</p></div>
            <RenderTierPicker />
          </div>
          <div className="setting">
            <div><b>Video decode</b><p className="dim">How a finished clip is unpacked from the model.</p></div>
            <VideoDecodePicker />
          </div>
          <div className="setting">
            <div><b>In a terminal</b><p className="dim">Download model files, or check the whole install.</p></div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Command text="npm run models" /><Command text="npm run doctor" /></div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '30px 0 12px', gap: 12 }}>
          <div><h2 className="display" style={{ fontSize: 28, margin: 0 }}>Models</h2>
            {!!bundles?.length && <div className="dim" style={{ marginTop: 6 }}>{ready.length} of {bundles.length} bundles ready · {Math.round(ready.reduce((n, b) => n + b.gb, 0))} GB in use</div>}</div>
          <button type="button" className="btn sm" disabled={busy} onClick={() => void load(true)}><Icon name="redo" size={13} />{busy ? 'Checking...' : 'Re-check'}</button>
        </div>
        {!bundles && <div aria-label="Checking models" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{[0, 1, 2, 3].map((i) => <div key={i} className="tile skeleton" />)}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {bundles?.map((b) => (
            <div key={b.id} className="tile" style={{ flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%' }}>
                <span className="badge" style={b.ready ? { background: 'rgba(110,231,168,.14)', color: 'var(--ok)' } : b.optional ? undefined : { background: 'rgba(255,93,108,.14)', color: 'var(--bad)' }}>{b.ready ? 'ready' : 'missing'}</span>
                <b>{b.label}</b>
                <span className="dim" style={{ marginLeft: 'auto' }}>{b.gb} GB{b.optional ? ' · optional' : ''} · <span className="mono">{b.id}</span></span>
              </div>
              <div className="dim" style={{ fontSize: 12.5 }}>{b.purpose}</div>
              <div className="label" style={{ textTransform: 'none', letterSpacing: 0 }}>{b.license}</div>
              {b.licenseWarning && <div style={{ color: 'var(--accent)', fontSize: 12.5 }}>{b.licenseWarning}</div>}
              {!b.ready && (
                <div className="compiled">
                  {b.missingFiles.map((f) => <div key={f.file}>models/{f.dir}/{f.file}  ← {f.override ? `set by ${f.override} in .env (not downloaded)` : `${f.repo}${f.gated ? ' (gated: accept the license on Hugging Face first)' : ''}`}</div>)}
                  {b.missingNodes.map((n) => <div key={n.class}>custom nodes: {n.pack}  ← {n.url}</div>)}
                </div>
              )}
            </div>
          ))}
          {bundles?.length === 0 && <div className="empty">Could not read the engine. Start ComfyUI and press Re-check.</div>}
        </div>
      </div>
    </div>
  );
}
