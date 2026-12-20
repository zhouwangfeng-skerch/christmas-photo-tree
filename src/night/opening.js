import { makeGreeting } from './handwriting.js';

const get = id => document.getElementById(id);
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => (n = clamp(n), n * n * (3 - 2 * n));
const inkStart = .22;
const written = inkStart + 6.8;
const lift = written + .32;
const gather = lift + 1.66;
const glow = gather + 2.65;
const end = glow + 2.55;

// The same visible-page clock drives the lettering, tree and aurora.
export function makeOpening(motion, request, resetTree, show, signal) {
    const main = get('night');
    const title = document.querySelector('.greeting');
    const divider = get('divider');
    const button = get('replay');
    const skip = get('skip');
    const sky = get('aurora');
    const backdrop = get('lake');
    const write = makeGreeting(get('handwriting'), signal);
    const controls = [button, get('tree'), get('wish'), get('sky-switch')];
    // Show the usable gallery on first load. The title replays the full introduction.
    let elapsed = end;
    let stage, rise, shift, zoom, city, ink = -1;

    function resize() {
        shift = (innerWidth - title.offsetWidth) / 2 - title.offsetLeft;
        city = backdrop.dataset.city;
        const ratio = innerWidth / innerHeight;
        const landscape = ratio > 1.3;
        const ice = city === 'iceberg';
        // Clear the towers in the landscape painting and the moon in the ice scenes.
        let fraction = ratio > .7 ? .74 : .9;
        if (landscape) fraction = ice ? .475 : .56;
        zoom = Math.max(1, Math.min(innerWidth * fraction, innerHeight * 1.1) / button.offsetWidth);
        const middle = ratio <= .7 ? .449 : .407;
        const top = ice && !landscape
            ? innerHeight * .436
            : innerHeight * middle - button.offsetHeight * zoom / 2;
        rise = top - title.offsetTop;
    }

    function enter(next) {
        if (stage === next) return;
        stage = main.dataset.stage = next;
        const ready = next === 'ready';
        const skipping = document.activeElement === skip;
        skip.hidden = ready;
        for (const control of controls) control.disabled = !ready;
        show(next === 'aurora' || ready, false);
        if (ready) {
            sky.style.opacity = '';
            if (skipping) button.focus({ preventScroll: true });
        }
    }

    function tick(seconds) {
        if (stage === 'ready') return 1;
        if (!zoom || city !== backdrop.dataset.city) resize();
        elapsed = Math.min(end, elapsed + seconds);
        const nextInk = clamp((elapsed - inkStart) / (written - inkStart));
        if (ink !== nextInk) write(ink = nextInk);

        const still = 1 - ease((elapsed - lift) / 1.38);
        title.style.transform = still ? 'translate(' + shift * still + 'px, ' + rise * still + 'px) scale(' + (1 + (zoom - 1) * still) + ')' : '';
        const ornament = ease((elapsed - lift - .6) / .95);
        divider.style.opacity = String(ornament);
        divider.style.transform = 'scaleX(' + ornament + ')';

        if (elapsed < lift) enter('writing');
        else if (elapsed < gather) enter('lifting');
        else if (elapsed < glow) enter('tree');
        else if (elapsed < end) {
            enter('aurora');
            sky.style.opacity = String(ease((elapsed - glow) / (end - glow)));
        } else enter('ready');
        return clamp((elapsed - gather) / (glow - gather - .22));
    }

    function finish() {
        elapsed = end;
        request();
    }
    skip.addEventListener('click', finish, { signal });
    button.addEventListener('click', () => {
        if (stage !== 'ready') return;
        resetTree();
        elapsed = 0;
        enter('writing');
        tick(0);
        request();
    }, { signal });
    motion.addEventListener('change', () => { if (motion.matches) finish() }, { signal });
    signal.addEventListener('abort', () => {
        title.style.transform = '';
        divider.style.opacity = divider.style.transform = '';
        sky.style.opacity = '';
    }, { once: true });
    tick(0);
    return { resize, tick, get active() { return stage !== 'ready'; } };
}
