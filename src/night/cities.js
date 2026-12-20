import { attachLandmarks, loadShores } from './landmarks.js';

export function mountCities(signal) {
    const cities = [
        { id: 'hangzhou', city: '杭州', spot: '西湖', asset: 'lake' },
        { id: 'beijing', city: '北京', spot: '故宫' },
        { id: 'shanghai', city: '上海', spot: '外滩' },
        { id: 'guangzhou', city: '广州', spot: '珠江' },
        { id: 'shenzhen', city: '深圳', spot: '湾畔' },
        { id: 'arctic', city: '北极', spot: '极光' },
        { id: 'iceberg', city: '冰山', spot: '月夜' }
    ];
    const control = document.querySelector('#cities');
    const toggle = document.querySelector('#city-button');
    const list = document.querySelector('#city-list');
    const place = toggle.querySelector('.place');
    const sky = document.querySelector('#lake');
    const error = control.querySelector('.load-error');
    const preference = 'christmas.city';
    const lookup = id => cities.find(c => c.id === id);
    const label = c => c.city + ' · ' + c.spot;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const main = document.getElementById('night');
    const originalTitle = document.title;
    let current, pending, active, fade, dismiss;

    function select(c) {
        current = c;
        sky.dataset.city = c.id;
        sky.dispatchEvent(new Event('scenechange'));
        toggle.querySelector('use').setAttribute('href', '#' + c.id);
        place.firstChild.nodeValue = c.city;
        place.querySelector('span').textContent = ' · ' + c.spot;
        toggle.querySelector('small').textContent = c.id.toUpperCase();
        toggle.setAttribute('aria-label', '切换城市与风景，当前' + label(c));
        document.title = c.city + ' · ' + c.spot + ' | 圣诞夜';
        main.setAttribute('aria-label', document.title);
        for (const option of list.children) {
            if (option.dataset.city === c.id) option.setAttribute('aria-current', 'page');
            else option.removeAttribute('aria-current');
        }
    }

    function change(c, remember = true) {
        pending?.abort();
        pending = null;
        clearTimeout(dismiss);
        error.textContent = '';
        control.removeAttribute('aria-busy');
        if (c === current) return;
        control.setAttribute('aria-busy', 'true');
        const picture = document.createElement('picture');
        picture.className = c.id;
        // Cancel superseded loads and resize listeners without retaining old paintings.
        const lifetime = new AbortController();
        pending = lifetime;
        const asset = c.asset || c.id;
        const file = '/assets/' + asset;
        const details = loadShores(c.id, asset);
        for (const [ratio, suffix] of [['7/10', 'portrait'], ['13/10', 'square']]) {
            const source = document.createElement('source');
            source.media = '(max-aspect-ratio: ' + ratio + ')';
            source.srcset = file + '-' + suffix + '.webp';
            picture.append(source);
        }
        const image = new Image();
        image.alt = '';
        image.draggable = false;
        image.fetchPriority = 'high';
        image.addEventListener('load', () => {
            if (pending !== lifetime) return;
            const old = sky.lastElementChild;
            pending = null;
            active?.abort();
            active = lifetime;
            attachLandmarks(picture, image, c.id, lifetime.signal, details);
            sky.append(picture);
            select(c);
            control.removeAttribute('aria-busy');
            if (old) {
                if (reduced.matches || !picture.animate) old.remove();
                else {
                    fade?.finish();
                    const animation = picture.animate([{ opacity: 0 }, { opacity: 1 }], {
                        duration: 560, easing: 'ease-in-out'
                    });
                    fade = animation;
                    animation.onfinish = animation.oncancel = () => {
                        old.remove();
                        if (fade === animation) fade = null;
                    };
                }
            }
            if (remember) {
                const url = new URL(location.pathname, location.origin);
                url.searchParams.set('city', c.id);
                history.replaceState(history.state, '', url);
                try { localStorage.setItem(preference, c.id) } catch { /* optional */ }
            }
        }, { once: true, signal: lifetime.signal });
        image.addEventListener('error', () => {
            if (pending !== lifetime) return;
            lifetime.abort();
            pending = null;
            control.removeAttribute('aria-busy');
            if (!current && c !== cities[0]) change(cities[0]);
            error.textContent = c.city + '夜景加载失败，请重试';
            dismiss = setTimeout(() => { error.textContent = '' }, 3200);
        }, { once: true, signal: lifetime.signal });
        picture.append(image);
        image.src = c.id === 'arctic' ? '/assets/hd/arctic.webp' : file + '.webp';
    }

    function reveal(open, focus = false) {
        toggle.setAttribute('aria-expanded', String(open));
        list.hidden = !open;
        if (focus) {
            if (open) (list.querySelector('[aria-current]') || list.firstElementChild).focus();
            else toggle.focus({ preventScroll: true });
        }
    }

    for (const c of cities) {
        const option = document.createElement('a');
        const url = new URL(location.pathname, location.origin);
        url.searchParams.set('city', c.id);
        option.href = url.href;
        option.dataset.city = c.id;
        const mark = toggle.querySelector('.mark').cloneNode(true);
        mark.querySelector('use').setAttribute('href', '#' + c.id);
        const name = document.createElement('span');
        name.textContent = c.city;
        const spot = document.createElement('small');
        spot.textContent = c.spot;
        option.append(mark, name, spot);
        option.addEventListener('click', event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            reveal(false, true);
            change(c);
        }, { signal });
        list.append(option);
    }

    toggle.addEventListener('click', event => reveal(list.hidden, event.detail === 0), { signal });
    document.addEventListener('pointerdown', event => {
        if (!list.hidden && !control.contains(event.target)) reveal(false);
    }, { signal });
    document.addEventListener('focusin', event => {
        if (!list.hidden && !control.contains(event.target)) reveal(false);
    }, { signal });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !list.hidden) {
            event.preventDefault();
            reveal(false, true);
            return;
        }
        if (!control.contains(event.target)) return;
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        if (list.hidden) return reveal(true, true);
        const options = [...list.children];
        const index = options.indexOf(document.activeElement);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
            : (index + step + options.length) % options.length;
        options[next].focus();
    }, { signal });
    signal.addEventListener('abort', () => {
        pending?.abort();
        active?.abort();
        fade?.cancel();
        clearTimeout(dismiss);
        control.removeAttribute('aria-busy');
        error.textContent = '';
        reveal(false);
        list.replaceChildren();
        sky.replaceChildren();
        delete sky.dataset.city;
        document.title = originalTitle;
    }, { once: true });

    const query = new URLSearchParams(location.search).get('city');
    let saved;
    try { saved = lookup(localStorage.getItem(preference)) } catch { /* private browsing */ }
    const initial = query ? lookup(query) : saved;
    change(initial || cities[0], Boolean(query || saved));
}
