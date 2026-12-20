const { min, max, sin, cos, exp } = Math;
const clamp = x => max(0, min(x, 1));
const reach = t => 1.12 * (1 - exp(-1.94 * t));
// Fixed shells keep every spark on its trajectory, even after a resize or a skipped frame.
function shell(start, x, y, radius, gold, seed) {
    const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    const count = gold ? 80 : 61;
    const sparks = Array.from({ length: count }, (_, i) => {
        const angle = (i + rand() * 1.5) * 2 * Math.PI / count;
        const speed = (.77 + .31 * rand()) * (i % 4 ? 1 : .56 + .24 * rand());
        return {
            vx: cos(angle) * speed, vy: sin(angle) * speed, fall: .073 + .093 * rand(),
            tail: (.63 + .48 * rand()) * (gold ? 1 : .57),
            life: 1.95 + rand() * .95, phase: rand() * 6.28
        };
    });
    return { start, x, y, radius, gold, sparks };
}
const shells = [
    shell(1.55, .785, .39, .055, false, 11),
    shell(2.09, .87, .33, .045, true, 23),
    shell(10.6, .85, .365, .041, true, 61),
    shell(18.1, .896, .36, .043, false, 43),
    shell(18.88, .79, .326, .039, true, 91)
];

function draw(ctx, w, h, age, burst, city) {
    const { gold, sparks, radius } = burst;
    const portrait = clamp((1.2 - w / h) * 1.7);
    const r = min(radius * h, (gold ? .066 : .078) * w);
    const high = city && w / h >= 1.3;
    const x = w * (burst.x + .016 * portrait - (high ? .035 : 0));
    const y = h * (burst.y + .049 * portrait - (high ? .091 : 0));
    const size = max(.62, min(1.8, r / 34));
    const tone = gold ? '#ffbf80' : '#9cc8ff';
    const fade = clamp(age * 12) * clamp((2.85 - age) / 1.5) * (gold ? 1 : .7);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 1.42);
    halo.addColorStop(0, gold ? '#fff4cf' : '#deefff');
    halo.addColorStop(.38, tone + '67');
    halo.addColorStop(1, tone + '00');
    ctx.globalAlpha = fade * (.22 + .48 * exp(-6 * age)) * clamp(1.8 - age);
    ctx.fillStyle = halo;
    ctx.fillRect(x - 1.5 * r, y - 1.5 * r, 3 * r, 3 * r);

    // Drag slows the sparks as gravity bends the trailing embers down.
    // Batch the tapered segments by brightness to avoid a gradient per trail.
    const bands = [new Path2D(), new Path2D(), new Path2D()];
    ctx.fillStyle = gold ? '#fff9e3' : '#d6eaff';
    for (const p of sparks) {
        const light = fade * clamp((p.life - age) * 2.3);
        if (light <= 0) continue;
        const delay = min(age, p.tail) * .25;
        const flicker = .74 + .24 * sin(age * 11 + p.phase);
        let px = x + p.vx * r * reach(age);
        let py = y + r * (p.vy * reach(age) + p.fall * age * age);
        const dot = size * (1.05 + .64 * flicker);
        ctx.globalAlpha = light * flicker;
        ctx.fillRect(px - dot / 2, py - dot / 2, dot, dot);
        for (let i = 1; i <= 4; i++) {
            const t = age - i * delay;
            const nx = x + r * p.vx * reach(t);
            const ny = y + r * (p.vy * reach(t) + p.fall * t * t);
            const intensity = light * flicker * (1.26 - .23 * i);
            if (intensity > .07) {
                const path = bands[intensity > .51 ? 2 : intensity > .23 ? 1 : 0];
                path.moveTo(px, py);
                path.lineTo(nx, ny);
            }
            px = nx;
            py = ny;
        }
    }
    bands.forEach((path, i) => {
        ctx.strokeStyle = i === 2 ? ctx.fillStyle : tone;
        ctx.lineWidth = size * (.59 + .24 * i);
        ctx.globalAlpha = [.26, .51, .81][i] * min(1, fade * 3);
        ctx.stroke(path);
    });
}

export function fjordFireworks(ctx, w, h, t, city) {
    if (!(w > 0 && h > 0 && t >= 0)) return;
    const phase = t % 26;
    ctx.save();
    try {
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const burst of shells) {
            const age = phase - burst.start;
            if (age > 0 && age < 2.85) draw(ctx, w, h, age, burst, city);
        }
    } finally {
        ctx.restore();
    }
}
