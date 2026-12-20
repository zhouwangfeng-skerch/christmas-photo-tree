import { createHolidayScript } from './english.js';

const ns = 'http://www.w3.org/2000/svg';
function node(tag, attributes, parent) {
    const shape = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) shape.setAttribute(key, value);
    parent.append(shape);
    return shape;
}

export function makeGreeting(svg, signal) {
    const defs = node('defs', {}, svg);
    const ink = node('linearGradient', { id: 'gold-ink', gradientUnits: 'userSpaceOnUse',
        x1: 0, y1: 24, x2: 0, y2: 227 }, defs);
    for (const [offset, color] of [[0, '#ffdc8d'], [.46, '#fff8db'], [.76, '#ffe4af'], [1, '#ffc667']]) {
        node('stop', { offset, 'stop-color': color }, ink);
    }
    const group = node('g', { class: 'ink', fill: 'url(#gold-ink)' }, svg);
    const strokes = createHolidayScript();
    let duration = 0;
    for (const stroke of strokes) {
        stroke.path = node('path', {}, group);
        stroke.start = duration;
        stroke.seconds = .069 + stroke.length / 822;
        duration += stroke.seconds + stroke.pause;
    }
    const pen = node('g', { visibility: 'hidden', class: 'pen' }, svg);
    const halo = node('radialGradient', { id: 'nib-light' }, defs);
    node('stop', { offset: '0', 'stop-color': '#fff6cf' }, halo);
    node('stop', { offset: '.28', 'stop-color': '#ffd067', 'stop-opacity': .6 }, halo);
    node('stop', { offset: '1', 'stop-color': '#ffa524', 'stop-opacity': 0 }, halo);
    node('circle', { r: 61, fill: 'url(#nib-light)' }, pen);
    node('path', { d: 'M0-44Q2-2 34 0Q2 2 0 44Q-2 2-34 0Q-2-2 0-44Z', fill: '#fff3ba' }, pen);
    node('circle', { r: 6.4, fill: '#fff' }, pen);
    const motes = Array.from({ length: 32 }, (_, i) =>
        node('circle', { r: 1.1 + (i % 4) * .74, fill: i % 2 ? '#ffc460' : '#fff6cd' }, svg));

    signal.addEventListener('abort', () => {
        for (const node of [defs, group, pen, ...motes]) node.remove();
        svg.dataset.strokes = '0';
    }, { once: true });

    // Ease into each downstroke and decelerate again at the pen lift.
    function distance(stroke, t) {
        return stroke.length * (t - .054 * Math.sin(2 * Math.PI * t));
    }

    return function write(progress) {
        const now = progress * duration;
        let done = 0, current;
        for (const stroke of strokes) {
            const t = progress === 1 ? 1 : Math.max(0, Math.min(1, (now - stroke.start) / stroke.seconds));
            const length = distance(stroke, t);
            if (t !== stroke.previous) {
                stroke.path.setAttribute('d', stroke.render(length));
                stroke.previous = t;
            }
            if (t === 1) done++;
            else if (t > 0) current = stroke.point(length);
        }
        if (svg.dataset.strokes !== String(done)) svg.dataset.strokes = done;
        pen.setAttribute('visibility', current ? 'visible' : 'hidden');
        if (current) pen.setAttribute('transform', 'translate(' + current.join(' ') + ')');
        for (let i = 0; i < motes.length; i++) {
            const age = .31 * ((now * 2.1 + i * .618) % 1);
            const past = now - age;
            const s = strokes.find(v => past >= v.start && past < v.start + v.seconds);
            const bit = motes[i];
            if (!s || progress >= 1) {
                bit.setAttribute('opacity', 0);
                continue;
            }
            const [x, y] = s.point(distance(s, (past - s.start) / s.seconds));
            bit.setAttribute('cx', x + Math.sin(i * 5.1) * age * 150);
            bit.setAttribute('cy', y + Math.cos(i * 5.1) * age * 125 + age * age * 370);
            bit.setAttribute('opacity', .97 * (1 - age / .31));
        }
    };
}
