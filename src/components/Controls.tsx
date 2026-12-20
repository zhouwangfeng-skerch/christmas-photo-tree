import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Close, type Photo } from './Album';

export function Modal({ children, onClose, viewer }: {
    children: ReactNode; onClose: () => void; viewer?: boolean;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current!;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return <dialog ref={ref} aria-labelledby="panel-title" className={viewer ? 'viewer' : ''}
        onCancel={event => { event.preventDefault(); onClose(); }}
        onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
        {children}
    </dialog>;
}

export function Viewer({ photos, index, onChange, onClose }: {
    photos: Photo[]; index: number; onChange: (index: number) => void; onClose: () => void;
}) {
    const next = (delta: number) => onChange((index + delta + photos.length) % photos.length);
    const touch = useRef(0);
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft') next(-1);
            if (e.key === 'ArrowRight') next(1);
        };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    });
    return <section onTouchStart={event => { touch.current = event.touches[0].clientX; }}
        onTouchEnd={event => {
            const delta = event.changedTouches[0].clientX - touch.current;
            if (Math.abs(delta) > 50) next(delta > 0 ? -1 : 1);
        }}>
        <Close onClick={onClose} />
        <img className="full-photo" alt={photos[index].name} src={photos[index].url} />
        <div className="pager">
            {photos.length > 1 && <button onClick={() => next(-1)} aria-label="上一张">
                <svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>
            </button>}
            <span id="panel-title" aria-live="polite">{photos[index].top && '树顶 · '}{index + 1} / {photos.length}</span>
            {photos.length > 1 && <button onClick={() => next(1)} aria-label="下一张">
                <svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>
            </button>}
        </div>
    </section>;
}

export function Wish({ onClose, onSend }: { onClose: () => void; onSend: (value: string) => void }) {
    const [words, setWords] = useState('');
    return <form id="writing" onSubmit={e => {
        e.preventDefault();
        if (words.trim()) onSend(words.trim().replace(/\s+/g, ' '));
    }}>
        <Close onClick={onClose} />
        <div className="ornament" aria-hidden="true">✦</div>
        <h2 id="panel-title">许个心愿</h2>
        <label className="letter">
            <textarea placeholder="写下你的圣诞心愿…" aria-label="圣诞心愿" maxLength={48}
                value={words} onChange={e => setWords(e.target.value)} required />
            <span id="count">{words.length} / 48</span>
        </label>
        <p>心愿只在此刻绽放，不会上传或保存</p>
        <button className="send" type="submit" disabled={!words.trim()}>点亮星光</button>
    </form>;
}

export function Fullscreen() {
    const [full, setFull] = useState(false);
    useEffect(() => {
        const update = () => setFull(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', update);
        return () => document.removeEventListener('fullscreenchange', update);
    }, []);
    if (!document.fullscreenEnabled) return null;
    const label = full ? '退出全屏' : '全屏欣赏';
    return <button type="button" id="expand" aria-label={label} title={label} className={full ? 'active' : ''}
        onClick={() => full ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>
            <path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>
        </svg>
    </button>;
}

export function Sound({ file, onError }: {
    file: File | null; onError: () => void;
}) {
    const ref = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    useEffect(() => {
        const audio = ref.current!;
        const url = file ? URL.createObjectURL(file) : '/winter-bells.mp3';
        audio.volume = .35;
        audio.src = url;
        audio.play().catch(e => {
            if (file && e.name !== 'AbortError') onError();
        });
        return () => {
            audio.pause();
            if (file) URL.revokeObjectURL(url);
        };
    }, [file, onError]);

    const label = playing ? '暂停音乐' : '播放音乐';
    return <>
        <audio loop ref={ref} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        <button type="button" id="sound" title={label} aria-label={label} aria-pressed={playing}
            onClick={() => {
                const audio = ref.current!;
                if (audio.paused) audio.play().catch(onError);
                else audio.pause();
            }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 17.5V6l11-2.5V15M9 9l11-2.5"/>
                <ellipse cx="6" cy="17.8" rx="3" ry="2.3" transform="rotate(-22 6 17.8)"/>
                <ellipse cx="17" cy="15.3" rx="3" ry="2.3" transform="rotate(-22 17 15.3)"/>
            </svg>
            <span className="equalizer" hidden={!playing}><i/><i/><i/><i/><i/></span>
        </button>
    </>;
}
