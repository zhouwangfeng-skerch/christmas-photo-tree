import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { photoSlots } from '../utils/photoLayout';

export type Photo = { url: string; name: string; top: boolean };
type Pick = 'top' | 'bulk';

// An upload belongs to its own picker. Changing the soundtrack or a different
// branch must not release URLs which are still being shown.
function useSelection(top: boolean) {
    const [photos, setPhotos] = useState<Photo[]>([]);
    useEffect(() => () => {
        for (const photo of photos) URL.revokeObjectURL(photo.url);
    }, [photos]);

    function replace(files: File[]) {
        setPhotos(files.map(file => ({ url: URL.createObjectURL(file), name: file.name, top })));
    }
    return { photos, replace };
}

const examples: Photo[] = [
    ['arctic', '北极雪山'], ['lake', '杭州西湖'], ['beijing', '北京故宫'],
    ['shanghai', '上海外滩'], ['guangzhou', '广州珠江'], ['shenzhen', '深圳湾畔'],
].map(([asset, name], i) => ({ name, url: '/assets/' + asset + '-square.webp', top: i === 0 }));

export function useAlbum() {
    const cover = useSelection(true);
    const branches = useSelection(false);
    const [useDefaults, setUseDefaults] = useState(false);
    const [visible, setVisible] = useState(true);

    // Keep the same layout when opening the viewer, hiding photos or switching scenes.
    const defaults = useDefaults ? examples : null;
    const { photos, slots } = useMemo(() => {
        const photos = [
            ...(cover.photos.length ? cover.photos : defaults?.filter(p => p.top) ?? []),
            ...(branches.photos.length ? branches.photos : defaults?.filter(p => !p.top) ?? []),
        ];
        return { photos, slots: photoSlots(photos.length, photos[0]?.top ?? false) };
    }, [cover.photos, branches.photos, defaults]);
    function choose(kind: Pick, files: File[]) {
        if (kind === 'top') cover.replace(files.slice(0, 1));
        else branches.replace(files.sort((a, b) => a.name.localeCompare(b.name, 'zh', { numeric: true })));
        setVisible(true);
    }
    function reset(loadDefaults: boolean) {
        cover.replace([]);
        branches.replace([]);
        setUseDefaults(loadDefaults);
        setVisible(true);
    }
    return { photos, slots, choose, reset, visible, setVisible };
}

export function Close({ onClick }: { onClick: () => void }) {
    return <button className="close" type="button" onClick={onClick} aria-label="关闭">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>
    </button>;
}

export function Album({ album, onClose, onView }: {
    album: ReturnType<typeof useAlbum>; onClose: () => void; onView: (index: number) => void;
}) {
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const pending = useRef<AbortController | null>(null);
    useEffect(() => () => pending.current?.abort(), []);

    async function pick(event: ChangeEvent<HTMLInputElement>, kind: Pick) {
        const files = Array.from(event.target.files ?? []);
        event.target.value = '';
        if (!files.length) return;
        pending.current?.abort();
        const task = new AbortController();
        pending.current = task;
        setLoading(true);
        setError('');
        const accepted: File[] = [];
        // Validate one image at a time so a large phone album need not decode in parallel.
        for (const file of files) {
            if (!file.type.startsWith('image/')) continue;
            const probe = new Image();
            probe.src = URL.createObjectURL(file);
            try {
                await probe.decode();
                accepted.push(file);
            } catch {
                // Leave the existing photo in place if its replacement cannot be read.
            } finally {
                URL.revokeObjectURL(probe.src);
            }
            if (task.signal.aborted) return;
        }
        if (files.length !== accepted.length) setError(`有 ${files.length - accepted.length} 张照片无法读取，请换用 JPG 或 PNG`);
        if (accepted.length) album.choose(kind, accepted);
        setLoading(false);
    }

    const { photos, visible, setVisible } = album;
    const count = photos.filter(item => !item.top).length;
    return <section className="panel album">
        <Close onClick={onClose} />
        <h2 id="panel-title">照片树</h2>
        <p className="caption">照片仅在当前页面显示，不会上传到服务器，刷新后清除</p>
        <div className="pickers">
            <label className="file-picker">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.7 6 6.6.8-4.8 4.6 1.3 6.6L12 17l-5.8 3 1.3-6.6-4.8-4.6L9.3 8Z"/></svg>
                上传顶部照片
                <small>{photos[0]?.top ? '已选 1 张' : '星星下方 · 单张'}</small>
                <input type="file" accept="image/*" aria-label="上传顶部照片" disabled={loading}
                    onChange={event => pick(event, 'top')} />
            </label>
            <label className="file-picker">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="5.5" y="3" width="16" height="15" rx="2"/>
                    <path d="M2 7v12a2 2 0 0 0 2 2h14M6 15l4-4 3 3 4-5 4 5"/><circle cx="10" cy="7.5" r="1"/>
                </svg>
                上传其他照片
                <small>{count ? '已选 ' + count + ' 张' : '挂在树上 · 可多选'}</small>
                <input type="file" accept="image/*" multiple aria-label="上传其他照片" disabled={loading}
                    onChange={event => pick(event, 'bulk')} />
            </label>
        </div>
        {(loading || error) && <p role="status" className="caption">{loading ? '正在读取照片…' : error}</p>}
        {count > 0 && <p className="caption">
            树上共 {album.slots.length} 张照片，点击可查看原图
        </p>}
        {photos.length > 0 && <div className="filmstrip">
            {photos.map((photo, index) =>
                <button key={photo.url} type="button" onClick={() => onView(index)} aria-label={'查看 ' + photo.name}>
                    <img loading="lazy" draggable="false" src={photo.url} alt="" />
                    {photo.top && <span aria-hidden="true">✦</span>}
                </button>)}
        </div>}
        <div className="album-links">
            {photos.length > 0 && <button onClick={() => setVisible(!visible)}>{visible ? '隐藏照片' : '显示照片'}</button>}
            <button disabled={loading} onClick={() => { album.reset(true); setError(''); }}>
                {photos.length ? '重置到清单' : '使用默认照片'}
            </button>
            {photos.length > 0 && <button disabled={loading} onClick={() => { album.reset(false); setError(''); }}>清空照片</button>}
        </div>
        <button type="button" className="send" onClick={onClose} disabled={loading}>返回圣诞树</button>
    </section>;
}
