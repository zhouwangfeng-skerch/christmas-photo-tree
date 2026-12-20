// node scripts/check_album.cjs [http://127.0.0.1:3000/] [--production]
// Requires Playwright and a running local dev or preview server.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const args = process.argv.slice(2);
const production = args.includes('--production');
const base = new URL(args.find(arg => arg !== '--production') || 'http://127.0.0.1:3000/');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const output = process.env.PREVIEW_DIR;
const asset = file => path.resolve(__dirname, '../public/assets', file + '.webp');

// Half a second of mono PCM silence keeps this test independent of bundled music.
function wavFixture() {
    const sampleRate = 8000;
    const bytes = sampleRate * 0.5 * 2;
    const buffer = Buffer.alloc(44 + bytes);
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + bytes, 4);
    buffer.write('WAVEfmt ', 8);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20); // PCM
    buffer.writeUInt16LE(1, 22); // mono
    buffer.writeUInt32LE(sampleRate, 24);
    buffer.writeUInt32LE(sampleRate * 2, 28);
    buffer.writeUInt16LE(2, 32);
    buffer.writeUInt16LE(16, 34);
    buffer.write('data', 36);
    buffer.writeUInt32LE(bytes, 40);
    return { name: 'silence.wav', mimeType: 'audio/wav', buffer };
}

async function check(engine, phone) {
    const name = phone ? 'phone' : 'desktop';
    const canvas2D = !phone && process.env.CANVAS_2D === '1';
    const browser = await engine.launch(phone ? {} : {
        channel: 'chrome', args: canvas2D ? ['--disable-webgl'] : [],
    });
    try {
        const page = await browser.newPage({
            viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
            reducedMotion: phone ? 'reduce' : 'no-preference',
            hasTouch: phone,
        });
        page.setDefaultTimeout(9000);
        const errors = [];
        const unexpectedRequests = [];
        page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
        await page.route('**/*', route => {
            const req = route.request();
            const url = new URL(req.url());
            const legacy = /^\/(?:api\/|feishu|login|photos_manifest\.json|photos\/)/i.test(url.pathname);
            if (req.method() !== 'GET' || legacy || (url.origin !== base.origin && url.protocol !== 'data:')) {
                unexpectedRequests.push(req.method() + ' ' + url.origin + url.pathname);
                return route.abort();
            }
            return route.continue();
        });
        const shot = async label => {
            if (!output) return;
            fs.mkdirSync(output, { recursive: true });
            await page.screenshot({ path: path.join(output, name + '-' + label + '.png') });
        };
        const click = label => page.getByRole('button', { name: label, exact: true }).click();
        const filmstrip = () => page.locator('.filmstrip button').evaluateAll(buttons => buttons.map(button => ({
            src: button.querySelector('img').src, name: button.getAttribute('aria-label').replace(/^查看 /, ''),
        })));
        const pick = async (label, files, count) => {
            const previous = await page.locator('.filmstrip img').evaluateAll(images => images.map(img => img.src));
            await page.getByLabel(label, { exact: true }).setInputFiles(files);
            await page.waitForFunction(({ previous, count }) => {
                const images = [...document.querySelectorAll('.filmstrip img')];
                return !document.querySelector('.album input:disabled') && images.length === count
                    && images.some(img => !previous.includes(img.src));
            }, { previous, count });
            return filmstrip();
        };
        const mounted = count => page.waitForFunction(n => {
            const items = [...document.querySelectorAll('.polaroid')];
            return items.length === n && (!n || items.some(el => +el.style.opacity > 0)) && items.every(el => {
                const img = el.querySelector('img');
                const r = el.getBoundingClientRect();
                return img.naturalWidth > 0 && el.style.transform
                    && r.x > 0 && r.y > 0 && r.right <= innerWidth && r.bottom <= innerHeight;
            });
        }, count);
        const cards = () => page.locator('.polaroid').evaluateAll(nodes => nodes.map(button => ({
            index: Number(button.dataset.photoIndex),
            branch: button.dataset.branchIndex,
            src: button.querySelector('img').src,
            name: button.querySelector('img').alt,
        })));
        const checkCopies = async (photos, hasTop = false) => {
            const first = Number(hasTop);
            const total = photos.length - first;
            const expected = total ? Math.max(10 - first, total) : 0;
            await mounted(first + expected);
            const items = await cards();
            const occurrences = Array(photos.length).fill(0);
            for (const { index, src, name } of items) {
                assert.ok(Number.isInteger(index) && index >= 0 && index < photos.length);
                assert.deepEqual({ src, name }, photos[index]);
                occurrences[index]++;
            }
            if (hasTop) assert.equal(occurrences[0], 1, 'the top photo must appear exactly once');
            const body = occurrences.slice(first);
            if (total) {
                assert.equal(Math.min(...body), Math.floor(expected / total));
                assert.equal(Math.max(...body), Math.ceil(expected / total));
            }
            return items;
        };
        const viewer = async (photos, index) => {
            const img = page.locator('.full-photo');
            await img.waitFor();
            await img.evaluate(el => el.decode());
            assert.equal(await img.getAttribute('alt'), photos[index].name);
            assert.equal(await img.evaluate(el => el.src), photos[index].src);
            assert.equal((await page.locator('.pager #panel-title').innerText()).replace(/^树顶 · /, ''),
                (index + 1) + ' / ' + photos.length);
        };
        const tree = page.locator('#tree');
        const nextFrame = () => page.evaluate(() => new Promise(requestAnimationFrame));
        // Null selects bare branches. Omitting the index selects any exposed print.
        const hit = (index, exclude) => page.evaluate(({ index, exclude }) => {
            const bare = index === null;
            const nodes = document.querySelectorAll(bare ? '#tree' : '.polaroid');
            for (const [slot, button] of nodes.entries()) {
                const source = Number(button.dataset.photoIndex);
                if (!bare && (slot === exclude || (index !== undefined && source !== index))) continue;
                if (+getComputedStyle(button).opacity === 0) continue;
                const rect = button.getBoundingClientRect();
                for (const row of bare ? [.5, .36, .64] : [.5]) {
                    for (const column of bare ? [.22, .78, .1, .9, .5] : [.5]) {
                        const x = Math.round(rect.left + column * rect.width);
                        const y = Math.round(rect.top + row * rect.height);
                        const clear = [-3, 0, 3].every(dx => document.elementFromPoint(x + dx, y)?.closest('button') === button);
                        if (clear) return { x, y, slot, source };
                    }
                }
            }
            return null;
        }, { index, exclude });
        const activate = async (index, exclude = -1) => {
            // The requested print can be on the far side. Advance up to one turn,
            // including when automatic rotation is disabled by reduced motion.
            let target = await hit(index, exclude);
            for (let turns = 0; !target && index !== null && turns < 12; turns++) {
                await tree.press('ArrowRight');
                await tree.press('ArrowRight');
                await nextFrame();
                target = await hit(index, exclude);
            }
            assert.ok(target, 'no exposed center for ' + (index === null ? 'tree' : 'photo ' + index));
            const { x, y, slot } = target;
            if (phone) await page.touchscreen.tap(x, y);
            else await page.mouse.click(x, y);
            return slot;
        };
        const viewCard = async (photos, index, exclude) => {
            const slot = await activate(index, exclude);
            await viewer(photos, index);
            await click('关闭');
            return slot;
        };
        const rotateTree = async (anchors, scattered) => {
            const state = scattered ? 'scattered' : 'assembled';
            const centers = () => page.locator('.polaroid').evaluateAll(nodes => nodes.map(button => {
                const r = button.getBoundingClientRect();
                return r.left + r.width / 2;
            }));
            const checkState = async () => {
                await mounted(10);
                assert.deepEqual(await cards(), anchors, state + ' photo-to-branch mapping changed');
                assert.equal(await tree.getAttribute('aria-pressed'), String(scattered), 'expected ' + state + ' tree');
            };
            await checkState();
            if (scattered && !phone) {
                // No input after the transition. A fixed gallery would not follow the spinning particles.
                const idle = await centers();
                await page.waitForFunction(previous => {
                    const prints = [...document.querySelectorAll('.polaroid')];
                    return prints.filter((button, i) => {
                        const r = button.getBoundingClientRect();
                        return Math.abs(r.left + r.width / 2 - previous[i]) > 5;
                    }).length > 5;
                }, idle, { timeout: 5000 });
                await checkState();
                console.log(name, 'scattered photos rotate automatically');
            }
            // Exercise both capture targets. Dragging a print must not open it on release.
            const start = scattered ? await hit() : await hit(null);
            assert.ok(start, 'missing ' + state + ' drag target');
            const { x, y } = start;
            const step = (phone ? 90 : 164) * (x < page.viewportSize().width / 2 ? 1 : -1);
            await page.mouse.move(x, y);
            await page.mouse.down();
            const initial = await centers();
            // Sample twice so a print passing through the same projected x at
            // the end of the drag is still counted as moving with the branch.
            await page.mouse.move(x + step, y, { steps: 6 });
            await nextFrame();
            const midway = await centers();
            await page.mouse.move(x + 2 * step, y, { steps: 6 });
            await page.waitForTimeout(130); // Release at rest, without inertial spin.
            await page.mouse.up();
            await nextFrame();
            assert.equal(await page.locator('dialog[open]').count(), 0, 'drag opened a dialog');
            const final = await centers();
            const moved = initial.filter((x, i) =>
                Math.max(Math.abs(x - midway[i]), Math.abs(x - final[i])) > (phone ? 12 : 20));
            assert.ok(moved.length > 5, state + ': only ' + moved.length + ' prints moved horizontally');
            await checkState();
            await shot(scattered ? 'scattered-rotated' : 'rotated');
            console.log(name, state, moved.length + '/10 prints followed the drag');
        };
        await page.goto(base.href);
        if (canvas2D) {
            assert.ok(await page.locator('#lights').evaluate(canvas => !!canvas.getContext('2d')),
                'expected Canvas 2D fallback');
        }
        const checkScenery = async id => {
            const picture = page.locator('#lake[data-city="' + id + '"] picture.' + id);
            await picture.waitFor();
            if (id !== 'iceberg' && id !== 'arctic') {
                const canvas = picture.locator('canvas.landmarks[data-detail="hd"]');
                await canvas.waitFor();
                const pixels = await canvas.evaluate(c => [c.width, c.height]);
                assert.ok(pixels[0] >= (phone ? 1440 : 3200) && pixels[1] >= (phone ? 2500 : 1800));
            }
            await picture.evaluate(async p => {
                const style = getComputedStyle(p, p.matches('.arctic') ? '::after' : '::before');
                const urls = [...style.backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
                if (!urls.length) throw Error('scenery is missing');
                await Promise.all(urls.map(async ([, url]) => {
                    const img = new Image();
                    img.src = url;
                    await img.decode();
                    if (img.naturalWidth < 1200) throw Error('undersized texture: ' + url);
                }));
            });
        };
        await checkScenery('hangzhou');
        assert.equal(await page.locator('#handwriting .ink path').count(), 7);
        await page.locator('#photos').waitFor();
        assert.equal(await page.getByLabel(/密钥|密码/).count(), 0);
        assert.equal(await page.getByRole('button', { name: /登录|登出/ }).count(), 0);
        assert.deepEqual(unexpectedRequests, []);
        await click('上传照片');
        const body = ['shanghai-portrait', 'iceberg-square', 'lake', 'guangzhou-square', 'beijing-portrait'].map(asset);
        await checkCopies(await pick('上传顶部照片', asset('arctic'), 1), true);
        await checkCopies(await pick('上传其他照片', body, 6), true);
        await shot('album');
        await click('返回圣诞树');
        await shot('tree');
        await click('设置');
        const settings = page.locator('dialog[open] .settings');
        await settings.waitFor();
        assert.doesNotMatch(await settings.innerText(), /手势|摄像头|gesture|camera|登录|登出|密钥/i);
        assert.equal(await settings.getByRole('button', { name: /手势|摄像头|gesture|camera/i }).count(), 0);
        const previousAudio = await page.evaluate(() => document.querySelector('audio')?.src ?? '');
        await page.getByLabel('上传背景音乐').setInputFiles(wavFixture());
        await page.waitForFunction(previous => {
            const src = document.querySelector('audio')?.src;
            return src?.startsWith('blob:') && src !== previous;
        }, previousAudio);
        await click('关闭');
        await click('我的照片');
        await pick('上传顶部照片', asset('shenzhen-square'), 6);
        const replaced = await pick('上传其他照片', [...body.slice(1), asset('arctic-portrait')], 6);
        await click('返回圣诞树');
        await checkCopies(replaced, true);
        assert.equal(await page.locator('.polaroid[data-photo-index="0"] img').getAttribute('alt'), 'shenzhen-square.webp');
        assert.ok(await page.evaluate(async () => (await Promise.all([...document.querySelectorAll('.polaroid img, audio')]
            .map(async img => (await fetch(img.src)).ok))).every(Boolean)));
        console.log(name, 'top, bulk, music, same-count replacement OK');
        await activate(0);
        await viewer(replaced, 0);
        await click('下一张');
        await viewer(replaced, 1);
        assert.equal(await page.locator('.full-photo').getAttribute('alt'), 'arctic-portrait.webp');
        await shot('viewer');
        await page.keyboard.press('Escape');
        for (const id of ['beijing', 'shanghai', 'guangzhou', 'shenzhen', 'arctic', 'iceberg', 'hangzhou']) {
            await page.locator('#city-button').click();
            await page.locator('#city-list [data-city="' + id + '"]').click();
            await checkScenery(id);
            await mounted(10);
        }
        await page.locator('#sky-switch').click();
        assert.equal(await page.locator('#aurora').isHidden(), true);
        await page.locator('#sky-switch').click();
        await page.locator('#replay').click();
        await page.locator('#skip').click();
        await mounted(10);
        await click('许个心愿');
        await page.getByLabel('圣诞心愿').fill('圣诞快乐');
        await click('点亮星光');
        await page.locator('.wish-line').waitFor();
        console.log(name, 'viewer, seven scenes, sky, replay, wish OK');
        await click('我的照片');
        await click('隐藏照片');
        await mounted(0);
        await click('显示照片');
        await mounted(10);
        await click('重置到清单');
        const defaults = await filmstrip();
        assert.equal(defaults.length, 6);
        for (const { src } of defaults) {
            assert.equal(new URL(src).origin, base.origin);
            assert.match(new URL(src).pathname, /^\/assets\/.*\.webp$/i);
        }
        await checkCopies(defaults, true);
        await click('清空照片');
        await mounted(0);
        await click('使用默认照片');
        assert.deepEqual(await filmstrip(), defaults);
        await checkCopies(defaults, true);
        await click('清空照片');
        await mounted(0);
        await checkCopies(await pick('上传其他照片', [asset('shenzhen')], 1));
        const single = await pick('上传其他照片', [asset('shenzhen')], 1);
        await checkCopies(single);
        await page.getByLabel('上传顶部照片').setInputFiles({
            name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image'),
        });
        await page.getByText(/无法读取/).waitFor();
        await checkCopies(single);
        const five = await pick('上传其他照片', body, 5);
        await checkCopies(five);
        const thumb = await page.locator('.filmstrip button').last().boundingBox();
        await page.mouse.move(thumb.x + 10, thumb.y + 15);
        await page.mouse.down();
        await page.mouse.move(thumb.x + 18, thumb.y + 15, { steps: 4 });
        await page.mouse.up();
        await viewer(five, 4);
        await click('下一张');
        await viewer(five, 0);
        await click('上一张');
        await viewer(five, 4);
        await click('关闭');
        await click('返回圣诞树');
        await shot('five');
        const anchors = await cards();
        assert.ok(anchors.every(card => card.branch), 'missing branch index');
        assert.equal(new Set(anchors.map(card => card.branch)).size, 10, 'prints must hang on distinct branches');
        await rotateTree(anchors, false);
        const first = await viewCard(five, 0);
        await viewCard(five, 2);
        await viewCard(five, 4);
        const duplicate = await viewCard(five, 0, first);
        assert.notEqual(first, duplicate);
        assert.equal(await tree.getAttribute('aria-pressed'), 'false');
        await activate(null);
        await page.locator('#tree[aria-pressed=true]').waitFor();
        if (!phone) {
            // The button travels while the pointer is down. Open the original image.
            const moving = await hit();
            assert.ok(moving, 'no visible print while the tree disperses');
            await page.mouse.click(moving.x, moving.y, { delay: 400 });
            await viewer(five, moving.source);
            await click('关闭');
        }
        await page.waitForTimeout(3300); // The old burst automatically gathered after 2.72s.
        await mounted(10);
        await shot('scattered');
        await rotateTree(anchors, true);
        await viewCard(five, 1);
        await viewCard(five, 3);
        assert.deepEqual(await cards(), anchors, 'viewing a scattered print must preserve its branch');
        assert.equal(await tree.getAttribute('aria-pressed'), 'true');
        await activate(null);
        await page.locator('#tree[aria-pressed=false]').waitFor();
        console.log(name, 'five photos, repeated copies, thumbnail paging and persistent scatter toggle OK');
        await click('我的照片');
        const dozen = [...body, ...['arctic', 'arctic-square', 'guangzhou', 'shanghai', 'lake-square', 'lake-portrait', 'shenzhen'].map(asset)];
        await checkCopies(await pick('上传其他照片', dozen.slice(0, 10), 10));
        const twelve = await pick('上传其他照片', dozen, 12);
        await click('返回圣诞树');
        const before = await checkCopies(twelve);
        await page.setViewportSize(phone ? { width: 844, height: 390 } : { width: 1024, height: 1024 });
        await mounted(12);
        await shot('many');
        assert.deepEqual(await cards(), before);
        assert.equal(await page.locator('dialog[open], .ornaments:focus-within').count(), 0);
        await page.waitForTimeout(10000); // Longer than the former 9s carousel interval.
        assert.deepEqual(await checkCopies(twelve), before);
        await viewCard(twelve, 11);
        console.log(name, '10 and 12 originals, orientation change, fixed order and last item OK');
        await click('我的照片');
        const buffer = fs.readFileSync(asset('arctic-square'));
        const large = Array.from({ length: 37 }, (_, i) => ({ name: 'sample-' + i + '.webp', mimeType: 'image/webp', buffer }));
        await checkCopies(await pick('上传其他照片', large, 37));
        await click('返回圣诞树');
        await click('设置');
        await settings.waitFor();
        assert.equal(await settings.getByRole('button', { name: /登录|登出/ }).count(), 0);
        await click('关闭');
        assert.deepEqual(unexpectedRequests, []);
        assert.deepEqual(errors, []);
        console.log(name, '37 originals, reset, reselect, invalid file and privacy OK',
            production ? '(production, direct access)' : '(development, direct access)');
    } finally {
        await browser.close();
    }
}

(async () => {
    await Promise.all([check(chromium, false), check(webkit, true)]);
})().catch(error => { console.error(error); process.exitCode = 1; });
