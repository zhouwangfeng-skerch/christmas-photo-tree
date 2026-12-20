import { useLayoutEffect, useRef, type MutableRefObject, type PointerEvent } from 'react';
import type { BranchAnchor, Projection, Scene } from '../night/scene.js';
import type { Photo } from './Album';
import { attachPhotos, type photoSlots } from '../utils/photoLayout';

interface Props {
    photos: Photo[];
    slots: ReturnType<typeof photoSlots>;
    onView: (index: number) => void;
    scene: MutableRefObject<Scene | null>;
    projector: MutableRefObject<((frame: Projection) => void) | null>;
}

export default function PhotoTree({ photos, slots, onView, scene, projector }: Props) {
    const layer = useRef<HTMLDivElement>(null);
    const hasCover = photos[0]?.top ?? false;
    const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);

    function capture(event: PointerEvent<HTMLButtonElement>) {
        if (!event.isPrimary || event.button !== 0) return;
        // The scene captures this pointer on the button. Only a tap opens it.
        press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    }

    function track(event: PointerEvent<HTMLButtonElement>) {
        const start = press.current;
        if (start?.id === event.pointerId) {
            start.moved ||= Math.hypot(start.x - event.clientX, start.y - event.clientY) > 12;
        }
    }

    useLayoutEffect(() => {
        const buttons = Array.from(layer.current!.querySelectorAll('button'));
        let previous: BranchAnchor[] | undefined;
        let pins: BranchAnchor[] = [];
        projector.current = frame => {
            const { width, height, cx, top, span, breadth, spread, progress } = frame;
            if (previous !== frame.anchors) {
                previous = frame.anchors;
                pins = attachPhotos(slots, frame.anchors);
                buttons.forEach((button, i) => { button.dataset.branchIndex = String(pins[i].index); });
            }
            // Read geometry once from the canvas. Project straight onto the buttons
            // without measuring the DOM or allocating a second layout each frame.
            const fade = Math.max(0, (progress - .55) / .45);
            const maxSize = Math.min(width * .9, height * .8);
            buttons.forEach((button, i) => {
                const slot = slots[i], pin = pins[i];
                const front = pin.front ?? 0, side = pin.side ?? 0;
                const base = slot.top ? Math.min(70, span * .105, breadth * .19)
                    : Math.min(56, breadth * .61 / slot.rows, span * .415 / slot.rows);
                const enlarged = Math.min(104, width * .17, span * .75 / slot.rows);
                const size = Math.min((base + Math.max(0, enlarged - base) * spread) * (.88 + .16 * front), maxSize);
                const roll = slot.roll + side * .085;
                const aspect = 1 - (.42 - .17 * spread) * side * side;
                const inset = size * .64;
                const hang = .555 * size;
                // Keep the top-center pin on the same light throughout the transition.
                const x = Math.min(width - inset, Math.max(inset, (pin.x ?? cx) - Math.sin(roll) * hang));
                const y = Math.min(height - inset, Math.max(inset, (pin.screenY ?? top) + Math.cos(roll) * hang));
                const order = String(Math.round(30 + (pin.depth ?? 0) * 28));
                const opacity = String(Math.round(fade * (1 - (.48 - .19 * spread) * Math.max(0, -front)) * 1000) / 1000);
                const style = button.style;
                style.transform = `translate3d(${x}px,${y}px,0) rotate(${roll}rad) scale(${size / 100}) scaleX(${aspect})`;
                if (style.zIndex !== order) style.zIndex = order;
                if (style.opacity !== opacity) style.opacity = opacity;
            });
        };
        scene.current?.request();
        return () => { projector.current = null; };
    }, [slots, scene, projector]);

    return <div className="ornaments" ref={layer}>
        {slots.map(({ source, top }, index) => <button type="button" key={index} className="polaroid"
            data-photo-index={source} aria-label={top ? '查看顶部照片' : '查看树身照片 ' + (source + 1 - Number(hasCover))}
            onPointerDown={capture} onPointerMove={track} onPointerUp={track}
            onPointerCancel={() => { press.current = null; }}
            onClick={event => {
                if (event.detail === 0 || !press.current?.moved) onView(source);
                press.current = null;
            }}>
            <img src={photos[source].url} draggable="false" alt={photos[source].name} />
        </button>)}
    </div>;
}
