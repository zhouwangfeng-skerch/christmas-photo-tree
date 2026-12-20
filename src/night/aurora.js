import { fjordFireworks } from './fireworks.js';

export function mountAurora(signal, rotating) {
    const canvas = document.getElementById('aurora');
    const ctx = canvas.getContext('2d');
    const toggle = document.getElementById('sky-switch');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const { sin, cos, exp, max, min, abs } = Math;
    const clamp = n => min(1, max(0, n));
    let w, h, time = 4.7, previous = 0, frameId, fadeAnimation;

    // A single ray has an emerald lower edge, a turquoise body and a long violet tail.
    // The same transparent texture is projected through several folds of the curtain.
    function makeRay(violet, emerald = false) {
        const texture = document.createElement('canvas');
        texture.width = 24;
        texture.height = 240;
        const c = texture.getContext('2d');
        const image = c.createImageData(texture.width, texture.height);
        const profile = (x, center, spread) => exp(-(((x - center) / spread) ** 2));
        for (let y = 0; y < texture.height; y++) {
            const altitude = .91 - y / texture.height;
            const edge = profile(altitude, .018, .048);
            const middle = profile(altitude, .083, .173);
            const high = profile(altitude, .32, .23);
            const envelope = clamp((altitude + .078) * 13) * clamp((.906 - altitude) * 6);
            for (let x = 0; x < texture.width; x++) {
                const pos = (y * texture.width + x) * 4;
                const a = envelope * profile(x, 11.5, 6);
                const intensity = .54 * edge + .5 * middle + .28 * high;
                image.data[pos] = (19 * edge + 6 * middle + (violet ? 65 : 12) * high) / intensity;
                image.data[pos + 1] = (123 * edge + 135 * middle + (violet ? 22 : 45) * high) / intensity;
                image.data[pos + 2] = (44 * edge + 82 * middle + (violet ? 73 : 61) * high) / intensity;
                if (emerald) {
                    const lime = clamp((.14 - altitude) * 8);
                    const cyan = clamp(altitude * 2.5);
                    image.data[pos] = 19 + 95 * lime;
                    image.data[pos + 1] = 251 - 116 * cyan;
                    image.data[pos + 2] = 97 + 62 * cyan;
                }
                image.data[pos + 3] = a * 255 * intensity;
            }
        }
        c.putImageData(image, 0, 0);
        return texture;
    }

    const teal = makeRay(false), violet = makeRay(true);
    function curtain(right, distant, step) {
        const t = time * (right ? -.38 : .32);
        const phase = (right ? 1.65 : .22) + (distant ? 2.45 : 0);
        const count = Math.ceil(w * (distant ? .48 : 1.1) / step);
        const size = distant ? 30 : 10;
        let lastX = -.2;
        for (let i = 0; i < count; i++) {
            const u = 1.38 * i / count - .27;
            const sweep = 11.3 * u + t * .75 + phase + .55 * sin(6 * u + .4 * t);
            const fold = 23 * u + t + phase + 1.4 * sin(9 * u - t);
            const d = .602 * u + .057 * sin(sweep) + .021 * sin(fold);
            const density = min(1.3, abs(d - lastX) * count / 1.38);
            lastX = d;
            const x = right ? 1 - d : d;
            const y = .22 + .34 * u + (w < h ? .058 : 0) + (right ? .035 : 0) + .075 * cos(sweep)
                + .027 * cos(fold) + .016 * sin(4 * u + t) + (distant ? .075 : 0);
            const shimmer = .77 + .11 * sin(150 * u + 1.8 * t) + .06 * sin(365 * u + 8 * t)
                + .15 * sin(51 * u + 1.7 * t + phase) + .1 * sin(915 * u + 13 * t);
            const energy = (.82 + .18 * sin(u * 17 + phase - t)) * shimmer
                * clamp((.49 - d) * 4.8) * clamp((u + .27) * 8);
            if (energy < .002) continue;
            const length = h * (.308 + .065 * sin(u * 13 + t * 1.35) + .042 * shimmer)
                * (1.18 - .54 * u) * (distant ? .71 : 1);
            const slope = (x - .48) * min(.63, .5 * w / h) + .06 * sin(t * .31);
            ctx.setTransform(1, 0, slope, 1, w * x, h * y);
            ctx.globalAlpha = min(1, step * energy * (distant ? .074 : .342) * (.048 + .98 * density));
            ctx.drawImage((right !== distant) ? violet : teal, -size / 2, -length * .91, size, length);
        }
    }

    // Each knot specifies the position, relative radiance and height of one
    // fold. Trace from the low western horizon to the high, near curtains.
    const ribbons = [
        [
            [-.09,.612,.22,.18],[.07,.567,.27,.19],[.16,.583,.24,.16],
            [.20,.613,.29,.14],[.29,.555,.40,.19],[.40,.538,.43,.18],
            [.51,.46,.58,.24],[.613,.392,.82,.33],[.662,.29,1.02,.41],
            [.614,.203,1.13,.49],[.645,.123,1.18,.53],[.712,.071,.96,.58],[.77,-.10,.61,.49]
        ],
        [
            [.023,.707,0,.10],[.083,.674,.36,.14],[.168,.631,.52,.18],
            [.247,.653,.47,.19],[.37,.629,.50,.20],[.50,.525,.42,.27],
            [.654,.434,.65,.33],[.77,.353,1,.42],[.85,.300,1.05,.42],
            [.828,.236,1.1,.47],[.882,.171,1.12,.58],[1,.09,.93,.63],[1.09,.013,.73,.68]
        ]
    ];

    function interpolate(a, b, c, d, f) {
        return b + .5 * f * (c - a + f * (2*a - 5*b + 4*c - d + f * (3*(b - c) + d - a)));
    }

    // Pre-sample the curves by distance so steep curtains keep their brightness.
    function arc(knots) {
        const points = [];
        let u = 0;
        for (let i = 0; i < knots.length - 1; i++) {
            const a = knots[max(i - 1, 0)], b = knots[i], c = knots[i + 1], d = knots[min(i + 2, knots.length - 1)];
            const size = Math.hypot(b[0] - c[0], .69 * (b[1] - c[1]));
            const count = Math.ceil(size * 1380);
            for (let j = 0; j < count; j++) {
                const point = b.map((_, k) => interpolate(a[k], b[k], c[k], d[k], j / count));
                points.push([...point, u]);
                u += size / count;
            }
        }
        return points;
    }

    const arcs = ribbons.map(arc);
    const green = makeRay(false, true);
    const lake = document.getElementById('lake');
    let fjord = false, showTime = 0, landmarks;
    const occlusion = document.createElement('canvas');
    function fjordCurtains(step) {
        const portrait = clamp((1.28 - w / h) * 1.6);
        const narrow = min(1, w / 1280);
        const width = 10 * narrow;
        const t = showTime * .31;
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < arcs.length; k++) {
            const row = arcs[k];
            const phase = 1.3 + k * 3;
            let oldX, oldY;
            for (let i = 0; i < row.length; i += step) {
                const [px, py, power, height, u] = row[i];
                const fold = 15 * u + phase + t * 1.17 + .86 * sin(8 * u - t);
                const small = 33 * u + 1.68 * sin(fold * .48) - t * 1.5;
                const x = px + (.009 + .014 * power) * sin(fold) + .005 * cos(small);
                const y = py + .012 * cos(fold + 1.7) + .006 * sin(small) + .016 * sin(9*u - t + phase)
                    + portrait * .05 * clamp((.64 - py) * 2);
                const slope = -.14 + .06 * sin(fold * .43);
                const distance = i ? 1380 / step * abs(x - oldX - slope * (y - oldY)) : 1;
                oldX = x;
                oldY = y;
                if (y < -.04 || x < -.095 || x > 1.09) continue;
                const streak = .96 + .19*sin(103*u + t) + .13*sin(254*u + t*6)
                    + .09*cos(511*u - t*2) + .13*sin(964*u + t*3);
                const life = .88 + .12*sin(25*u + t*.92 + phase) + .09*sin(51*u - t*1.2);
                const intensity = step * power * life * (.115 + .885 * min(1.5, distance));
                const length = h * height * (1.07 + .12 * sin(fold) + .23 * (streak - 1)) * (1 - .26 * portrait);
                const lean = slope * w / h;
                ctx.setTransform(1, 0, lean, 1, x * w, y * h);
                // A broad luminous veil behind the fine, vertically streaked rays.
                if (i % (4 * step) === 0) {
                    ctx.globalAlpha = clamp(intensity * .033);
                    ctx.drawImage(violet, -width * 5.8, -length * 1.4, width * 11.6, length * 1.57);
                    ctx.globalAlpha = clamp(intensity * .063);
                    ctx.drawImage(green, -width * 3.3, -length * .64, width * 6.6, length * .78);
                }
                ctx.globalAlpha = clamp(.137 * intensity * streak);
                ctx.drawImage(green, -width * .5, -length * .91, width, length);
            }
        }
        ctx.resetTransform();
        ctx.globalCompositeOperation = 'source-over';
    }

    function shadeForeground() {
        // Keep the star, lettering and touch controls in front of the light.
        const wide = w / h >= 1.3;
        const grad = ctx.createLinearGradient(0, 0, 0, h * (wide ? .20 : .31));
        grad.addColorStop(0, wide ? '#000c' : '#0002');
        grad.addColorStop(.48, wide ? '#000e' : '#0003');
        grad.addColorStop(.81, wide ? '#000f' : '#000b');
        grad.addColorStop(1, '#000');
        ctx.globalCompositeOperation = 'destination-in';
        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.translate(w * (wide ? .543 : .5), h * .51);
        ctx.scale(wide ? min(.116*w, .19*h) : min(.285*w, .211*h), h * .325);
        const fade = ctx.createRadialGradient(0, 0, .16, 0, 0, 1);
        fade.addColorStop(0, '#000e');
        fade.addColorStop(.5, '#000a');
        fade.addColorStop(1, '#0000');
        ctx.fillStyle = fade;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
    }

    // The unfocused mirror is sampled below the horizon, never fed back into itself.
    const mirror = document.createElement('canvas');
    const water = mirror.getContext('2d');
    function reflection() {
        water.clearRect(0, 0, mirror.width, mirror.height);
        water.drawImage(canvas, 0, 0, mirror.width, mirror.height);
        const horizon = Math.round(h * .773);
        const stride = max(1, Math.round(h / 680));
        for (let y = horizon; y < h; y += stride) {
            const depth = (y - horizon) / (h - horizon);
            const wave = sin(y*.19 + showTime*1.36) + .65*sin(y*1.19 - showTime*1.75)
                + .39*cos(y*2.37 + showTime) + .26*sin(y*y*.013 - showTime*3);
            const source = mirror.height * (.658 - .461 * depth + .025*wave);
            const offset = w * (.008 * wave - .049 * depth);
            ctx.globalAlpha = clamp(.32 + wave * .084) * clamp(depth * 11);
            ctx.drawImage(mirror, 0, source, mirror.width, 1.5, offset, y, w, stride);
        }
        ctx.globalAlpha = 1;
    }

    function render() {
        // While rotating, combine adjacent rays and compensate their brightness.
        // Keep the sky, reflections and fireworks moving on their usual clock.
        const step = rotating() ? 2 : 1;
        ctx.resetTransform();
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        if (fjord) {
            fjordCurtains(step);
            shadeForeground();
            reflection();
            if (!reduced.matches) fjordFireworks(ctx, w, h, showTime, !!landmarks);
            if (landmarks) {
                // Occlude sky light behind each spire; reflections remain visible on the water.
                ctx.globalCompositeOperation = 'destination-out';
                ctx.drawImage(occlusion, 0, 0);
                ctx.globalCompositeOperation = 'source-over';
            }
            return;
        }
        curtain(false, true, step);
        curtain(true, true, step);
        curtain(false, false, step);
        curtain(true, false, step);
        ctx.resetTransform();
        // Let the glow die out above the title and never obscure the corner controls.
        const fade = ctx.createLinearGradient(0, 0, 0, h * .27);
        fade.addColorStop(0, 'rgba(0,0,0,.15)');
        fade.addColorStop(.31, 'rgba(0,0,0,.32)');
        fade.addColorStop(1, 'black');
        ctx.globalCompositeOperation = 'destination-in';
        ctx.globalAlpha = 1;
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        // Snapshot once before drawing the water. Reading the destination canvas
        // for each strip can force a separate copy on every draw.
        water.clearRect(0, 0, w, h);
        water.drawImage(canvas, 0, 0);
        const horizon = Math.round(h * .769);
        const stride = max(1, Math.round(h / 480));
        for (let y = horizon; y < h; y += stride) {
            const fraction = (y - horizon) / (h - horizon);
            const ripple = sin(y * .28 + time * 1.1) + .73 * sin(y * 1.74 - time);
            const source = h * (.54 - .399 * fraction) + ripple * 10;
            ctx.globalAlpha = (.138 + .053 * ripple) * clamp(fraction * 9);
            ctx.drawImage(mirror, 0, source, w, 3, ripple * 9, y, w, stride);
        }
    }

    function animate(now) {
        frameId = 0;
        if (document.hidden || canvas.hidden || reduced.matches) return;
        if (now - previous > 1000 / 26) {
            const dt = min(.08, (now - previous) / 1000);
            time += dt;
            showTime += dt;
            previous = now;
            render();
        }
        frameId = requestAnimationFrame(animate);
    }

    function refresh() {
        cancelAnimationFrame(frameId);
        if (document.hidden || canvas.hidden) return;
        fjord = lake.dataset.city !== 'iceberg';
        landmarks = lake.lastElementChild?.querySelector('canvas.landmarks[data-ready]');
        const ratio = min(devicePixelRatio, 1440 / innerWidth, 1080 / innerHeight);
        w = canvas.width = Math.round(innerWidth * ratio);
        h = canvas.height = Math.round(innerHeight * ratio);
        // Cache only the part above water at the resolution of the animation.
        // The full-resolution static city stays untouched while the sky moves.
        if (landmarks) {
            occlusion.width = w;
            occlusion.height = Math.round(h * .772);
            occlusion.getContext('2d').drawImage(landmarks, 0, 0, w, h);
        }
        const divisor = fjord ? 13 : 1;
        mirror.width = max(1, Math.round(w / divisor));
        mirror.height = max(1, Math.round(h / divisor));
        previous = performance.now();
        render();
        if (!reduced.matches) frameId = requestAnimationFrame(animate);
    }

    function show(on, fade = true) {
        if (signal.aborted || on === !canvas.hidden) return;
        fadeAnimation?.cancel();
        canvas.hidden = !on;
        if (on) showTime = 0;
        toggle.setAttribute('aria-pressed', String(on));
        toggle.title = on ? '关闭极光' : '开启极光';
        toggle.setAttribute('aria-label', toggle.title);
        refresh();
        if (fade && on && !reduced.matches) fadeAnimation = canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 780 });
    }

    canvas.hidden = true;
    toggle.addEventListener('click', () => show(canvas.hidden), { signal });
    lake.addEventListener('landmarkchange', refresh, { signal });
    lake.addEventListener('scenechange', () => {
        showTime = 0;
        refresh();
    }, { signal });
    document.addEventListener('visibilitychange', refresh, { signal });
    window.addEventListener('resize', refresh, { signal });
    reduced.addEventListener('change', refresh, { signal });
    signal.addEventListener('abort', () => {
        cancelAnimationFrame(frameId);
        fadeAnimation?.cancel();
        canvas.hidden = true;
        landmarks = null;
    }, { once: true });
    return show;
}
