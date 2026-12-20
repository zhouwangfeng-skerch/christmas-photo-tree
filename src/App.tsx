import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Album, Close, useAlbum } from './components/Album';
import PhotoTree from './components/PhotoTree';
import { Fullscreen, Modal, Sound, Viewer, Wish } from './components/Controls';
import { mountScene, type Scene, type Projection } from './night/scene.js';
import { AuroraSwitch, Backdrop, Cities, Greeting } from './night/Scenery';

type Panel = 'wish' | 'album' | 'settings' | null;

export default function App() {
    const [dispersed, setDispersed] = useState(false);
    const [panel, setPanel] = useState<Panel>(null);
    const [viewer, setViewer] = useState<number | null>(null);
    const [wish, setWish] = useState('');
    const [music, setMusic] = useState<File | null>(null);
    const [error, setError] = useState('');
    const scene = useRef<Scene | null>(null);
    const projector = useRef<((frame: Projection) => void) | null>(null);
    const album = useAlbum();

    useLayoutEffect(() => {
        const events = new AbortController();
        scene.current = mountScene(events.signal, frame => projector.current?.(frame), setDispersed);
        return () => {
            events.abort();
            scene.current = null;
        };
    }, []);

    useEffect(() => {
        if (!wish) return;
        const timer = window.setTimeout(() => setWish(''), 6000);
        return () => clearTimeout(timer);
    }, [wish]);

    const audioError = useCallback(() => setError('音乐无法播放，请更换音频文件'), []);
    const close = () => {
        if (viewer !== null) setViewer(null);
        else setPanel(null);
    };
    const modalOpen = panel !== null || viewer !== null;

    return <main id="night" aria-label="杭州 · 西湖 | 圣诞夜">
        <Backdrop dispersed={dispersed} />
        {album.visible && <PhotoTree
            photos={album.photos} slots={album.slots} scene={scene} projector={projector} onView={setViewer} />}
        <header>
            <Cities />
            <div className="tools">
                <AuroraSwitch />
                <Sound file={music} onError={audioError}/>
                <Fullscreen />
                <button type="button" aria-label="设置" title="设置" onClick={() => setPanel('settings')}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8"/>
                        <circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>
                    </svg>
                </button>
            </div>
        </header>
        <Greeting wish={wish}/>
        <div className="actions">
            <div className="action-row">
                <button className="send" id="photos" aria-haspopup="dialog" onClick={() => setPanel('album')}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="16" rx="2.5"/>
                        <circle cx="8.5" cy="9" r="1.7"/><path d="m4 17 5-4 3 2 5-6 4 5"/>
                    </svg>
                    {album.photos.length ? '我的照片' : '上传照片'}
                </button>
                <button id="wish" type="button" aria-haspopup="dialog" onClick={() => setPanel('wish')}>
                    <svg viewBox="0 0 28 28" aria-hidden="true">
                        <path d="M12 4C11 12 10 13 3 14.5 10 16 11 17 12 25c1-8 2-9 9-10.5C14 13 13 12 12 4Z"/>
                        <path d="M21 2v7m-3.5-3.5h7M22 19v5m-2.5-2.5h5"/>
                    </svg>
                    许个心愿
                </button>
            </div>
            <p>
                <button type="button" className="tree-toggle" onClick={() => scene.current?.disperse(!dispersed)}>
                    {dispersed ? '再点聚拢' : '轻触散开'}
                </button>
                <span>·</span>{album.photos.length && album.visible ? '点照片放大' : '拖动旋转'}<span>·</span>点标题重播
            </p>
        </div>
        {error && <button className="notice" role="alert" onClick={() => setError('')}>{error} ×</button>}
        {modalOpen && <Modal onClose={close} viewer={viewer !== null}>
            {viewer !== null ? <Viewer photos={album.photos} index={viewer} onClose={close} onChange={setViewer} />
                : panel === 'album' ? <Album album={album} onClose={close} onView={setViewer} />
                : panel === 'wish' ? <Wish onClose={close} onSend={text => {
                    setWish(text);
                    scene.current?.illuminate();
                    close();
                }} />
                : <section className="panel settings">
                    <Close onClick={close} />
                    <h2 id="panel-title">场景设置</h2>
                    <div className="options">
                        <label className="file-picker">上传背景音乐 <span>{music?.name ?? '选择音频'}</span>
                            <input type="file" accept="audio/*" aria-label="上传背景音乐" onChange={event => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file) { setError(''); setMusic(file); }
                            }} />
                        </label>
                        {music && <button onClick={() => { setMusic(null); setError(''); }}>恢复默认音乐</button>}
                        <div className="tree-buttons">
                            <button onClick={() => { scene.current?.disperse(true); close(); }}>散开圣诞树</button>
                            <button onClick={() => { scene.current?.disperse(false); close(); }}>聚合圣诞树</button>
                        </div>
                    </div>
                </section>}
        </Modal>}
    </main>;
}
