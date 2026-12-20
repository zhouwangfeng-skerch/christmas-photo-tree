import { mountAurora } from './aurora.js';
import { mountCities } from './cities.js';
import { createLights } from './lights.js';
import { makeOpening } from './opening.js';

export function mountScene(signal, projectPhotos, onDisperse) {
    mountCities(signal);
    const listen = (target, type, handler) => target.addEventListener(type, handler, { signal });

    const TAU = Math.PI * 2;
    const { sin, cos, pow, min, max, sqrt } = Math;
    const clamp = t => max(0, min(1, t));
    const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const surface = document.getElementById('atmosphere');
    const ctx = surface.getContext('2d');
    const target = document.getElementById('tree');
    let lights = createLights(document.getElementById('lights'));
    let seed = 1225;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const noise = () => (random() + random() + random() - 1.5);
    const amber = [1, .51, .032], gold = [1, .68, .133], lemon = [1, .81, .406];
    const white = [1, .945, .754], copper = [1, .395, .042], frost = [.76, .87, 1];
    const iceBlue = [.48, .68, 1], silver = [.94, .956, 1], pearl = [1, .865, .64];
    const winter = [iceBlue, frost, silver, frost, pearl, white, iceBlue, silver, white, frost];
    const palette = [gold, lemon, amber, gold, white, gold, amber, lemon, copper, white];
    const colour = () => palette[Math.floor(random() * palette.length)];

    // Each anchor is a reference to a real light near the tip of a sprig.
    // Keep the same identities when the canvas is resized or the city changes.
    const anchors = [];
    const needles = [], garland = [], flecks = [], pools = [], snow = [], stars = [], wishes = [];
    function particle(set, angle, radius, y, size, tint, energy, flare = 0) {
        const spin = random() * TAU;
        const travel = .24 + random() * .97;
        set.push({
            a: angle, r: radius, y, size, tint, energy, flare,
            polar: flare ? tint : winter[set.length % winter.length],
            phase: TAU * random(), rate: 1.5 + random() * 4,
            drift: random(), orbit: .16 + travel * 1.08, orbitY: y + sin(spin) * travel * .69
        });
    }

    // Nine whorls of boughs. Small offshoots break up the silhouette at every level.
    function grow() {
        const tiers = [.113, .192, .278, .372, .475, .585, .697, .826, .956];
        tiers.forEach((tip, layer) => {
            const width = .416 * pow(tip, .94) + .008;
            const depth = min(tip, .126 + .15 * tip);
            const branches = 9 + layer * 3;
            for (let j = 0; j < branches; j++) {
                const angle = (j + noise() * .42) * TAU / branches + layer * 1.7;
                const length = width * (.86 + .18 * random());
                const end = tip + noise() * .041;
                const bend = noise() * .45;
                const sprigs = 6 + Math.floor(9 * tip);
                for (let i = 0; i < sprigs; i++) {
                    const u = .16 + .84 * (i + random()) / sprigs;
                    const tilt = (i % 2 ? 1 : -1) * (.08 + .16 * random());
                    const reach = random() * .17 + .03;
                    for (let k = 0; k < 8; k++) {
                        const v = random();
                        const along = min(1, u + reach * v);
                        const a = angle + bend * along + tilt * v + noise() * .105;
                        const r = length * (along + .038 * noise());
                        const y = end - depth * pow(1 - along, 1.6) - v * (.009 + .033 * tip)
                            + noise() * (.014 + tip * .019);
                        const s = .9 + 1.54 * pow(random(), 2.8);
                        particle(needles, a, r, y, s, colour(), .47 + random() * .61);
                        if (k === 0 && along >= .86) {
                            const anchor = needles[needles.length - 1];
                            anchor.index = anchors.length;
                            // Keep the tips on visible orbits, separated by their original tiers.
                            anchor.orbit = .61 + .36 * anchor.drift;
                            anchor.orbitY = anchor.y - .07;
                            anchors.push(anchor);
                        }
                    }
                }
            }
        });
        // Pendent lights, kept away from the central axis.
        for (let i = 0; i < 248; i++) {
            const u = pow(random(), .68);
            const y = .04 + .89 * u;
            const tint = [lemon, amber, white, gold, copper, gold][i % 6];
            particle(needles, TAU * random(), y * (.26 + random() * .166), y,
                2.15 + 2.48 * random(), tint, 1.1, i % 4 === 0 ? 2 : 1);
        }
        // A main filament, two thin strands and loose motes along a conical helix.
        for (let i = 0; i < 5600; i++) {
            const u = pow(random(), .73);
            const strand = i < 2000 ? 0 : i < 3000 ? 1 : i < 3640 ? -1 : 2;
            const free = strand === 2;
            const offset = free ? noise() * .028 : strand * (.006 + .01 * sin(u * 36));
            const radius = .022 + .465 * pow(u, .93) + offset + noise() * (free ? .028 : .002);
            const a = 3.86 * TAU * u + .16 * sin(u * 12) + .42;
            particle(garland, a, radius, .029 + u * .922 + offset + noise() * (free ? .019 : .002),
                free ? .72 + random() * 1.63 : .94 + random() * .66,
                strand === 0 ? (i % 2 === 0 ? lemon : gold) : colour(),
                strand === 0 ? .79 : free ? .72 : .44, i % 46 === 0 ? 2 : 0);
        }
        for (let i = 0; i < 1070; i++) {
            const u = random();
            particle(flecks, random() * TAU, (.10 + u * .43) * (.7 + random() * .61),
                u, .52 + random() * 1.35, colour(), .27 + .63 * random(), i % 57 ? 0 : 2);
        }
        for (let i = 0; i < 1540; i++) {
            const a = random() * TAU;
            const r = i < 710 ? .438 + noise() * .012 : i < 995 ? .50 + noise() * .008 : sqrt(random()) * .61;
            pools.push({ a, r, speed: .12 + random() * .12, phase: random() * TAU,
                size: .48 + pow(random(), 3) * 1.75, tint: colour() });
        }
        for (let i = 0; i < 880; i++) {
            snow.push({ x: random(), y: random(), phase: random() * TAU, depth: pow(random(), 2.2), drift: noise() });
        }
        for (let i = 0; i < 138; i++) {
            stars.push({ x: random(), y: random() * .71, phase: random() * TAU, size: 2 + pow(random(), 2) * 6 });
        }
        for (let i = 0; i < 680; i++) {
            const a = random() * TAU;
            const speed = .12 + pow(random(), .6) * .6;
            wishes.push({ vx: sin(a) * speed, vy: cos(a) * speed * .64, delay: random() * .33,
                size: random() * 2.2 + 1, tint: colour() });
        }
    }

    const landscape = matchMedia('(min-aspect-ratio: 13/10)');
    const backdrop = document.getElementById('lake');
    let width, height, cx, top, span, breadth, unit, base, snowCount, fjord;
    let time = 0, previous = 0, angle = -.21, drag = null, momentum = 0, wishAt = -20;
    let scheduled = 0, paused = false;
    let dispersed = false, separation = 0, pendingTurn = 0;
    let cloudX, cloudRadius;
    const show = mountAurora(signal, () => drag?.moved || Math.abs(momentum) > .5);
    function disperse(active) {
        if (dispersed === active) return;
        dispersed = active;
        onDisperse(active);
        request();
    }
    const opening = makeOpening(motion, request, () => {
        drag = null;
        pendingTurn = momentum = 0;
        wishAt = -20;
        disperse(false);
    }, show, signal);
    function resize() {
        width = surface.clientWidth;
        height = surface.clientHeight;
        const dpr = min(devicePixelRatio || 1, 2, 3200 / max(width, height));
        for (const canvas of [document.getElementById('lights'), surface]) {
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = 'lighter';
        lights.resize(width, height, dpr);
        fjord = backdrop.dataset.city !== 'iceberg';
        const wide = fjord && landscape.matches;
        cx = width * (wide ? .543 : .5);
        cloudX = wide ? width * .67 : cx;
        opening.resize();
        const title = document.querySelector('.greeting');
        const heading = title.offsetTop + title.offsetHeight;
        const action = document.querySelector('.actions').getBoundingClientRect().top;
        top = wide ? height * .16 : max(height * .253, heading + min(height * .076, width * .15));
        base = wide ? height * .783 : min(height * .782, action - height * .071);
        span = max(1, base - top);
        cloudRadius = wide ? width * .27 : min(width * .405, span * .8);
        const city = backdrop.lastElementChild?.classList.contains('cityscape');
        breadth = min(span * (wide ? .82 : 1.06), width * (wide ? .31 : city ? .605 : .745));
        unit = max(.48, min(span / 452, 1.75)) * min(1, max(.87, sqrt(breadth / span) * 1.05));
        snowCount = min(snow.length, Math.round(width * height / 2160) + 65);
        if (fjord) snowCount = Math.round(snowCount * .53);
        request();
    }

    // Flare geometry is drawn separately so even very fine rays remain sharp.
    function glint(x, y, size, alpha, cool = false) {
        if (alpha < .035) return;
        ctx.globalAlpha = clamp(alpha);
        ctx.fillStyle = cool ? '#e1eeff' : '#ffe7a7';
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.bezierCurveTo(x, y - size * .03, x + size * .03, y, x + size * .77, y);
        ctx.bezierCurveTo(x + size * .03, y, x, y + size * .03, x, y + size);
        ctx.bezierCurveTo(x, y + size * .03, x - size * .03, y, x - size * .77, y);
        ctx.bezierCurveTo(x - size * .03, y, x, y - size * .03, x, y - size);
        ctx.fill();
    }

    function glow(x, y, rx, ry, rgb, strength) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(rx, ry);
        const falloff = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        falloff.addColorStop(0, 'rgb(' + rgb + ')');
        falloff.addColorStop(.28, 'rgba(' + rgb + ', .48)');
        falloff.addColorStop(.64, 'rgba(' + rgb + ', .11)');
        falloff.addColorStop(1, 'rgba(' + rgb + ', 0)');
        ctx.fillStyle = falloff;
        ctx.globalAlpha = clamp(strength);
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
    }

    function treeLights(set, rotation, spread, kind, brightness) {
        const helix = kind === 1;
        const airy = kind === 2;
        // Expand in tree space. The same rotation drives the cloud and its photo pins.
        const center = cx + (cloudX - cx) * spread;
        const treeWidth = breadth * (1 - spread);
        const cloudWidth = cloudRadius * spread;
        // The garland and loose motes wind independently only while on the tree.
        const blendTurns = spread > 0 && spread < 1 && rotation !== angle;
        const turn = spread === 1 ? angle : rotation;
        // Canvas 2D uses a stable subset of ordinary lights. Preserve every
        // photo pin and flare, and spread the same light over a larger sprite.
        const step = lights.particleStep;
        const footprint = sqrt(step);
        for (let i = 0; i < set.length; i++) {
            const p = set[i];
            const sample = step > 1 && !p.flare && p.index === undefined;
            if (sample && i % step) continue;
            const loosen = spread * (.73 + .27 * p.drift);
            const phase = p.a + loosen * (p.drift - .5) * (p.index === undefined ? 3 : .75);
            const side = sin(phase + turn);
            const front = cos(phase + turn);
            const wave = sin(time * p.rate + p.phase);
            const r = p.r + wave * (airy ? .016 : .0013);
            const rise = airy ? .03 * cos(time * .64 + p.phase) : 0;
            const orbitSide = blendTurns ? sin(phase + angle) : side;
            const orbitFront = blendTurns ? cos(phase + angle) : front;
            const treeY = p.y + rise + front * r * (helix ? .13 : .097);
            const cloudY = p.orbitY + orbitFront * p.orbit * .095;
            const x = center + treeWidth * r * side + cloudWidth * p.orbit * orbitSide;
            const y = top + span * (treeY + (cloudY - treeY) * spread);
            if (p.index !== undefined) {
                // The ornament pin uses these very same screen coordinates.
                p.x = x;
                p.screenY = y;
                p.front = front;
                p.side = side;
                p.depth = front * (r + (p.orbit - r) * spread);
            }
            const facing = front + (orbitFront - front) * spread;
            const fade = helix ? .145 + .855 * ease((facing + .29) * 1.15) : .72 + .28 * facing;
            const shine = brightness * (.72 + .28 * wave) * p.energy * fade * (1 - .24 * loosen);
            const s = max(.45, p.size * unit * (1 + facing * .18) * (1 + wave * .13));
            const tint = fjord && !helix ? p.polar : p.tint;
            lights.draw(x, y, s * 4.65 * (sample ? footprint : 1), tint, shine * (fjord ? .99 : 1.19));
            if (p.flare) {
                lights.draw(x, y, s * 8.25, p.tint, shine * .63, 1);
                if (p.flare === 2) glint(x, y, (s * 2.28 + 3 * unit) * (1 + wave * .39), shine * (wave + .55));
            }
        }
    }

    // Vary brightness around the helix so the returning strand passes behind the tree.
    const strips = 384;
    const pathX = new Float32Array(strips + 1), pathY = new Float32Array(strips + 1);
    function ribbon(rotation, strength) {
        if (strength < .01) return;
        const rounds = 3.86 * TAU;
        const x = pathX, y = pathY;
        for (let i = 0; i <= strips; i++) {
            const u = i / strips;
            const angle = rounds * u + .16 * sin(u * 12) + .42 + rotation;
            const r = .022 + .465 * pow(u, .93);
            x[i] = cx + sin(angle) * r * breadth;
            y[i] = top + (.029 + u * .922 + cos(angle) * r * .13) * span;
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < strips; i += 4) {
            const u = (i + 2) / strips;
            const eye = cos(rounds * u + .16 * sin(u * 12) + .42 + rotation);
            const bright = ease((eye + .21) * 2.5) * .955 + .045;
            const power = strength * bright * (.77 + .23 * sin(time * 3 + u * 43));
            const gleam = pow(.5 + .5 * cos(time * 2.8 + u * 29), 16);
            if (gleam > .1) lights.draw(x[i], y[i], 42 * unit, gold, power * gleam * .42, 1);
            ctx.beginPath();
            ctx.moveTo(x[i], y[i]);
            for (let j = 1; j <= 4; j++) ctx.lineTo(x[i + j], y[i + j]);
            ctx.globalAlpha = power * .18;
            ctx.lineWidth = 10 * unit;
            ctx.strokeStyle = '#ff9216';
            ctx.stroke();
            ctx.globalAlpha = power * .34;
            ctx.lineWidth = 4 * unit;
            ctx.strokeStyle = '#ffb432';
            ctx.stroke();
            ctx.globalAlpha = power;
            ctx.lineWidth = 1.38 * unit;
            ctx.strokeStyle = '#ffe48b';
            ctx.stroke();
        }
        const front = ease((cos(rounds + .16 * sin(12) + .42 + rotation) + .21) * 2.5);
        const hot = front * strength;
        glow(x[strips], y[strips], 32 * unit, 23 * unit, '255,174,48', hot);
        glint(x[strips], y[strips], 13 * unit, hot);
    }

    function water(strength) {
        const level = base + span * .002;
        glow(cx, level, breadth * .57, span * .077, '255,143,37', .68 * strength);
        if (fjord) {
            // The bright columns are broken by short, wind-driven surface ripples.
            for (let i = -2; i <= 2; i++) {
                const xx = cx + i * breadth * .149;
                const shade = i % 2 ? '255,205,137' : '170,208,255';
                glow(xx, level + .135 * height, breadth * .135, height * .19, shade, .24 * strength);
            }
            for (let i = 0; i < 780; i++) {
                const p = snow[i], z = p.y;
                const wave = sin(98 * z + time * 1.86 + p.phase);
                const x = cx + ((i % 5 - 2) * .149 + .11 * (p.x - .5) + .023 * wave) * breadth;
                const y = level + (.018 + .227 * z) * height;
                ctx.globalAlpha = (.15 + .13 * wave) * strength * (1 - .72 * z);
                ctx.fillStyle = i % 5 % 2 ? '#ffdea2' : '#b8d9ff';
                ctx.fillRect(x, y, (2 + 16 * p.depth) * unit, (.42 + p.depth) * unit);
            }
        }
        const step = lights.particleStep;
        const diameter = 6.4 * unit * sqrt(step);
        for (let i = 0; i < pools.length; i += step) {
            const p = pools[i];
            const a = p.a + time * p.speed;
            const z = cos(a);
            const power = (.65 + .35 * sin(p.phase + time * 3)) * (.73 + .27 * z) * strength;
            lights.draw(cx + sin(a) * p.r * breadth, level + z * p.r * span * .119, p.size * diameter, p.tint, power);
        }
        // Shimmering horizontal fragments of the reflected lights.
        ctx.fillStyle = '#ffbd5b';
        for (let i = 0; i < 470; i++) {
            const p = snow[i];
            const z = p.y;
            const swell = sin(time * 2 + p.phase + z * 37);
            const x = cx + (p.x - .5) * breadth * (.78 - .42 * z) * (.2 + p.depth) + swell * 7;
            const y = level + span * (.009 + z * .457) + 1.2 * swell;
            ctx.globalAlpha = (.16 + .47 * pow((swell + 1) * .5, 3)) * (1 - z) * strength;
            ctx.fillRect(x, y, (2 + p.depth * 17) * unit, (.72 + p.depth) * unit);
        }
    }

    function topper(strength) {
        const pulse = sin(time * 2.45);
        if (fjord) glow(cx, top, span * .37, span * .0038, '255,224,184', strength * .60);
        const radius = span * .059 * (1 + pulse * .034);
        glow(cx, top, radius * 5.6, radius * 5.6, '255,143,36', .42 * strength);
        glow(cx, top, radius * 2.2, radius * 2.2, '255,190,49', .8 * strength);
        ctx.save();
        ctx.translate(cx, top);
        ctx.rotate(.07 * sin(time * .56));
        for (let i = 0; i < 18; i++) {
            const length = radius * (1.12 + .81 * (.5 + .5 * sin(i * 4.7 + time * 1.5)));
            ctx.rotate(TAU / 18);
            ctx.globalAlpha = strength * (.22 + .19 * sin(time * 2 + i * 13));
            ctx.fillStyle = '#ffc64a';
            ctx.beginPath();
            ctx.moveTo(-1, 0);
            ctx.lineTo(0, -length);
            ctx.lineTo(1, 0);
            ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = clamp(strength);
        for (let i = 0; i < 10; i++) {
            const a = TAU * i / 10, b = a + TAU / 10;
            const r1 = radius * (i % 2 ? .45 : 1);
            const r2 = radius * (i % 2 ? 1 : .45);
            ctx.fillStyle = i % 2 ? '#fff3ab' : '#ffb73a';
            ctx.beginPath();
            ctx.moveTo(cx, top);
            ctx.lineTo(cx + sin(a) * r1, top - cos(a) * r1);
            ctx.lineTo(cx + sin(b) * r2, top - cos(b) * r2);
            ctx.closePath();
            ctx.fill();
        }
        glow(cx, top, radius * .72, radius * .72, '255,251,193', .96 * strength);
        glint(cx, top, radius * 2.26, .26 * strength);
    }

    function weather() {
        for (let i = 0, count = min(stars.length, snowCount * .22); i < count; i++) {
            const p = stars[i];
            const x = p.x * width, y = p.y * height;
            const power = .32 + .25 * sin(time * 1.87 + p.phase);
            glint(x, y, p.size * unit, power, i % 3);
            lights.draw(x, y, p.size * 2.3 * unit, i % 3 ? frost : lemon, power * .43, 1);
        }
        for (let i = 0; i < snowCount; i++) {
            const p = snow[i];
            const d = p.depth;
            const x = ((p.x * width + 18 * sin(time * .48 + p.phase) + p.drift * time * 13 + (width + 24) * 500) % (width + 24)) - 12;
            const y = ((p.y * height + time * (9 + 26 * d)) % (height + 24)) - 12;
            const opacity = .51 + .24 * sin(time * 1.16 + p.phase);
            const near = i % 20 === 0;
            const diameter = near ? (10 + d * 15) : (3 + 10 * d);
            lights.draw(x, y, diameter * unit, frost, opacity * (near ? .65 : 1), near ? 1 : 0);
            if (!near && d > .67) lights.draw(x, y, diameter * 1.44 * unit, frost, opacity * .32, 1);
        }
    }

    function release(t) {
        if (t < 0 || t > 3.7) return;
        if (t < 1) {
            const rise = ease(t);
            const x = cx + breadth * .27 * sin(rise * TAU) * (1 - rise);
            const y = base - rise * span;
            glint(x, y, 23 * unit, 1);
            glow(x, y, 62 * unit, 62 * unit, '255,193,69', .85);
        }
        for (const p of wishes) {
            const dt = t - .86 - p.delay;
            if (dt <= 0 || dt > 2.4) continue;
            const s = 1 - Math.exp(-2.2 * dt);
            const x = cx + p.vx * s * breadth, y = top + (p.vy * s + .14 * dt * dt) * span;
            lights.draw(x, y, p.size * unit * 6.1, p.tint, 1.3 * (1 - ease(dt / 2.4)));
        }
    }

    function request() {
        if (!signal.aborted && !scheduled && !document.hidden && !paused) scheduled = requestAnimationFrame(frame);
    }

    function frame(now) {
        scheduled = 0;
        const dt = previous ? min(.06, (now - previous) * .001) : 0;
        previous = now;
        time += dt;
        // A single reversible transition. There is no automatic return after a click.
        separation = motion.matches ? Number(dispersed)
            : clamp(separation + (dispersed ? dt : -dt) / .82);
        // Drain coalesced pointer deltas on the display clock, including the
        // tail after release. Reduced motion redraws only on input, so apply it all.
        if (pendingTurn) {
            const remaining = motion.matches || Math.abs(pendingTurn) < .0001
                ? 0 : pendingTurn * Math.exp(-dt / .016);
            angle += pendingTurn - remaining;
            pendingTurn = remaining;
        }
        if (!drag) {
            angle += dt * ((motion.matches ? 0 : .123) + momentum);
            momentum *= Math.exp(-dt * 3.2);
        }
        const progress = opening.tick(dt);
        ctx.clearRect(0, 0, width, height);
        lights.clear?.();
        weather();
        let spread = 1;
        if (progress > 0) {
            spread = max(pow(1 - progress, 2.1), ease(separation));
            const brightness = ease(progress / .41);
            const strength = (1 - spread * .84) * brightness;
            water(strength);
            glow(cx, top + .68 * span, .445 * breadth, .50 * span,
                fjord ? '147,184,239' : '255,141,31', .32 * strength);
            treeLights(needles, angle, spread, 0, brightness);
            const winding = .48 * angle + .051 * time;
            ribbon(winding, pow(1 - spread, 14));
            treeLights(garland, winding, spread, 1, brightness);
            treeLights(flecks, -.71 * angle, spread, 2, brightness);
            const spark = ease((progress - .57) / .34);
            if (spark > 0) topper((.35 + .65 * strength) * spark);
        }
        if (!motion.matches) release(time - wishAt);
        lights.finish();
        // Use exactly the same projection and frame clock for the hanging photographs.
        projectPhotos({ anchors, cx, top, span, breadth, spread, progress, width, height });
        if (!motion.matches || opening.active) request();
    }

    // Rotate from either the tree or an ornament. Only a tap on the tree
    // itself toggles the spread. Photo taps belong to the album viewer.
    const stage = document.getElementById('night');
    listen(stage, 'pointerdown', event => {
        const hit = event.target.closest('#tree, .polaroid');
        if (!hit || event.button !== 0 || !event.isPrimary || drag) return;
        hit.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, onTree: hit === target, start: event.clientX, startY: event.clientY,
            x: event.clientX, t: event.timeStamp, moved: false };
        momentum = 0;
    });
    listen(stage, 'pointermove', event => {
        if (event.pointerId !== drag?.id) return;
        drag.moved ||= Math.hypot(event.clientX - drag.start, event.clientY - drag.startY) > (drag.onTree ? 6 : 12);
        if (!drag.moved) return;
        // A wider orbit needs a smaller angle for the same distance on screen.
        const delta = (event.clientX - drag.x) * 4.1 / max(1, breadth, 2 * cloudRadius * ease(separation));
        pendingTurn += delta;
        const elapsed = max(1, event.timeStamp - drag.t);
        const speed = max(-5, min(5, delta * 1000 / elapsed));
        momentum += (speed - momentum) * (1 - Math.exp(-elapsed / 45));
        drag.x = event.clientX;
        drag.t = event.timeStamp;
        request();
    });
    listen(stage, 'lostpointercapture', event => {
        if (event.pointerId !== drag?.id) return;
        momentum = 0;
        drag = null;
    });
    listen(stage, 'pointerup', e => {
        if (e.pointerId !== drag?.id) return;
        if (drag.onTree && !drag.moved) disperse(!dispersed);
        const idle = max(0, e.timeStamp - drag.t);
        if (!drag.moved || idle > 100 || motion.matches) momentum = 0;
        else momentum *= Math.exp(-idle / 45);
        drag = null;
    });
    listen(target, 'click', event => { if (event.detail === 0) disperse(!dispersed) });
    listen(target, 'keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            angle += event.key === 'ArrowLeft' ? -.28 : .28;
            request();
        }
    });
    listen(document, 'visibilitychange', () => {
        previous = 0;
        if (!document.hidden) request();
    });
    listen(motion, 'change', request);
    listen(backdrop, 'scenechange', resize);
    listen(window, 'resize', resize);
    listen(window, 'pageshow', resize);
    const observer = new ResizeObserver(resize);
    observer.observe(document.querySelector('.actions'));
    observer.observe(document.querySelector('.greeting'));
    document.fonts.ready.then(() => { if (!signal.aborted) resize(); });
    const canvas = document.getElementById('lights');
    listen(canvas, 'webglcontextlost', e => {
        e.preventDefault();
        paused = true;
    });
    listen(canvas, 'webglcontextrestored', () => {
        lights = createLights(canvas);
        paused = false;
        resize();
    });
    function illuminate() {
        wishAt = time;
        request();
    }
    signal.addEventListener('abort', () => {
        cancelAnimationFrame(scheduled);
        observer.disconnect();
        lights.dispose?.();
    }, { once: true });
    grow();
    resize();
    opening.tick(0);
    return { request, illuminate, disperse };
}
