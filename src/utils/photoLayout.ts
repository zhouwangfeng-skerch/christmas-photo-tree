import type { BranchAnchor } from '../night/scene.js';

const fillTo = 10;

// Shuffle whole sets so every original gets a turn before we repeat any.
// Keep the last print of one set away from its twin in the next set.
function branchSources(first: number, originals: number) {
    const sources: number[] = [];
    if (!originals) return sources;
    const count = Math.max(fillTo - first, originals);
    while (sources.length < count) {
        const order = Array.from({ length: originals }, (_, i) => first + i);
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }
        if (originals > 1 && sources.at(-1) === order[0]) {
            [order[0], order[1]] = [order[1], order[0]];
        }
        sources.push(...order.slice(0, count - sources.length));
    }
    return sources;
}

export function photoSlots(total: number, cover: boolean) {
    const first = Number(cover);
    const sources = branchSources(first, total - first);
    const count = sources.length;
    const rows = Math.max(2, Math.round((Math.sqrt(8 * count + 1) - 1) / 2));
    // A sparse gallery sits on the outer whorls. The lowest boughs have
    // room for two opposite ornaments. Give each selection a random azimuth.
    const levels = [.165, .255, .35, .45, .56, .67, .79, .79, .914, .914];
    const turn = Math.random() * 2 * Math.PI;
    const jitter = () => Math.random() * 2 - 1;
    return Array.from({ length: count + first }, (_, index) => {
        const slot = index - first;
        const top = slot < 0;
        const sparse = total <= fillTo;
        const tier = index;
        const level = top ? .091 : sparse ? levels[tier] : .16 + .75 * (slot + .5) / count;
        const opposite = sparse && (tier === 7 || tier === 9);
        const azimuth = turn + (tier - Number(opposite)) * 2.399963 + (opposite ? Math.PI : 0) + jitter() * .28;
        return {
            source: top ? 0 : sources[slot],
            top, level, azimuth, rows,
            roll: top ? 0 : .18 * jitter(),
        };
    });
}

// Match each slot to a single actual sprig, once per upload. Compare in
// tree-space, before any auto-spin, dragging or screen projection.
export function attachPhotos(slots: ReturnType<typeof photoSlots>, anchors: BranchAnchor[]) {
    const used = new Set<number>();
    return slots.map(slot => {
        const radius = .416 * slot.level ** .94 + .008;
        let best = anchors[0];
        let score = Infinity;
        for (const anchor of anchors) {
            if (used.has(anchor.index)) continue;
            const distance = 7 * (anchor.y - slot.level) ** 2 + (anchor.r - radius) ** 2
                + 2 * radius * anchor.r * (1 - Math.cos(anchor.a - slot.azimuth));
            if (distance < score) {
                best = anchor;
                score = distance;
            }
        }
        used.add(best.index);
        if (used.size === anchors.length) used.clear();
        return best;
    });
}
