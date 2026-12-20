// Horizon heights measured in the original wide, square and portrait paintings.
const waterlines = {
    hangzhou: [.738, .757, .763],
    beijing: [.734, .75, .759],
    shanghai: [.73, .757, .763],
    guangzhou: [.751, .761, .759],
    shenzhen: [.742, .758, .766]
};
const ramp = n => {
    n = Math.max(0, Math.min(1, n));
    return n*n*(3 - 2*n);
};

// The city paintings share a clear stretch of blue sky between their two banks.
// Sample that sky per scanline. Preserve buildings, trees, distant shore and water
// in a separate foreground, once per image load, never in the animation loop.
function draw(canvas, image, city) {
    const w = canvas.width = image.naturalWidth;
    const h = canvas.height = image.naturalHeight;
    const variant = w > h ? 0 : w === h ? 1 : 2;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const start = Math.floor(h * [.326, .44, .45][variant]);
    const horizon = Math.round(h * .772);
    // Enlarge the two banks around their outer edges on a narrow screen.
    // The join is in the open water behind the tree, well clear of all landmarks.
    const zoom = variant === 2 ? (city === 'hangzhou' ? 1.36 : city === 'shanghai' ? 1.15 : 1.1) : 1;
    const dy = horizon - Math.round(h * zoom * waterlines[city][variant]);
    if (zoom > 1) {
        for (let side = 0; side < 2; side++) {
            const left = side * Math.floor(w / 2);
            const width = side ? w - left : Math.floor(w / 2);
            ctx.drawImage(image, side * (w - width / zoom), 0, width / zoom, h, left, dy, width, h * zoom);
        }
    } else ctx.drawImage(image, 0, dy);
    ctx.clearRect(0, 0, w, start);
    const foreground = ctx.getImageData(0, start, w, h - start);
    const rgba = foreground.data;
    for (let row = 0; row < foreground.height; row++) {
        const y = (row + start) / h;
        const offset = 4 * row * w;
        let red = 0, green = 0, blue = 0;
        for (let k = 0; k < 21; k++) {
            const i = offset + 4 * Math.floor(w * (.44 + k * .006));
            red += rgba[i];
            green += rgba[i + 1];
            blue += rgba[i + 2];
        }
        red /= 21;
        green /= 21;
        blue /= 21;
        const shore = ramp((y - .719) / .052);
        for (let x = 0; x < w; x++) {
            const i = offset + x * 4;
            const edge = Math.abs(x / w - .5);
            const bank = ramp((edge - .114) / .133);
            const r = rgba[i], g = rgba[i+1], b = rgba[i+2];
            if (y >= .771) {
                // Keep reflected lamps and boats, mixing toward open water in the center.
                rgba[i+3] = 255 * (.36 + .64 * Math.max(bank, ramp((r - 28) / 56)));
                continue;
            }
            const colour = Math.max((blue - green) - (b - g), (r - red) * .68,
                (g - green) * .52, (blue - b) * .72);
            const ink = ramp((colour - 8) / 14);
            const silhouette = bank * ink;
            rgba[i+3] = 255 * Math.max(shore * (.36 + .64 * bank), silhouette);
        }
    }
    ctx.putImageData(foreground, 0, start);
    canvas.dataset.ready = 'true';
}

// Each native shore replaces a 637px crop in the original 1672px panorama.
// Keep the two banks independent, so a narrow view can bring the landmarks
// closer without stretching the pagoda, skyline or Ferris wheel vertically.
const shores = {
    // Water level in each square tile, and how far to move it outside a phone.
    hangzhou:  [[.614, .167], [.618, .015]],
    beijing:   [[.609, .09], [.609, .10]],
    shanghai:  [[.600, .15], [.601, .020]],
    guangzhou: [[.633, .04], [.632, .14]],
    shenzhen:  [[.607, .15], [.607, .10]]
};

export function loadShores(id, asset) {
    if (!shores[id]) return null;
    return Promise.all(['left', 'right'].map(async side => {
        const tile = new Image();
        tile.src = '/assets/hd/' + asset + '-' + side + '.webp';
        await tile.decode();
        return tile;
    })).catch(() => null);
}

// Key the smooth blue sky against a small sample on the open-water side.
// Work on native texels once when the scene loads, never inside a frame.
function isolateShore(tile, right, water) {
    const bank = document.createElement('canvas');
    const w = bank.width = tile.naturalWidth;
    const h = bank.height = tile.naturalHeight;
    const ctx = bank.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(tile, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h);
    const data = pixels.data;
    const feather = new Float32Array(w);
    const margin = Math.round(w * .025);
    for (let x = 0; x < w; x++) {
        feather[x] = ramp((right ? x : w - x) / (w * .24));
    }
    for (let y = 0; y < h; y++) {
        const row = y * w * 4;
        let red = 0, green = 0, blue = 0;
        const sample = row + 4 * (right ? margin : w - margin - 32);
        for (let i = sample; i < sample + 128; i += 4) {
            red += data[i];
            green += data[i+1];
            blue += data[i+2];
        }
        red /= 32;
        green /= 32;
        blue /= 32;
        const shore = ramp((y / h - water + .08) / .077);
        const top = ramp(y / 10);
        for (let x = 0; x < w; x++) {
            const i = row + 4 * x;
            const r = data[i], g = data[i+1], b = data[i+2];
            const ink = Math.max((blue - green) - (b - g), (r - red) * .76,
                (g - green) * .64, (blue - b) * .78);
            data[i+3] = 255 * top * feather[x] * Math.max(shore, ramp((ink - 10) / 17));
        }
    }
    ctx.putImageData(pixels, 0, 0);
    return bank;
}

function drawShores(canvas, image, city, banks) {
    const portrait = image.naturalWidth < image.naturalHeight;
    const square = image.naturalWidth === image.naturalHeight;
    const w = canvas.width = portrait ? 1440 : square ? 2304 : 3292;
    const h = canvas.height = portrait ? 2560 : square ? 2304 : 1852;
    const horizon = Math.round(h * .772);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const size = Math.round(w * (portrait ? .57 : square ? .43 : 637 / 1672));
    banks.forEach((bank, side) => {
        const [water, inset] = shores[city][side];
        const offset = Math.round(w * inset * (portrait ? 1 : square ? .34 : 0));
        const x = side ? w - size + offset : -offset;
        // Keep the West Lake boat in proportion. Stretch only open water below it.
        const split = city === 'hangzhou' && side ? .81 : water;
        const line = Math.round(bank.height * split);
        const y = horizon - Math.round(size * water);
        const height = Math.round(size * split);
        ctx.drawImage(bank, 0, 0, bank.width, line, x, y, size, height);
        ctx.drawImage(bank, 0, line, bank.width, bank.height - line, x, y + height, size, h - y - height);
    });
    canvas.dataset.ready = 'true';
    canvas.dataset.detail = 'hd';
}

export function attachLandmarks(picture, image, id, signal, details) {
    if (!waterlines[id]) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'landmarks';
    let banks;
    const redraw = () => {
        try {
            if (banks) drawShores(canvas, image, id, banks);
            else draw(canvas, image, id);
            picture.classList.add('cityscape');
        } catch {
            // If a device cannot allocate the canvas, show the original city in full.
            picture.classList.remove('cityscape');
            delete canvas.dataset.detail;
            delete canvas.dataset.ready;
        }
    };
    picture.append(canvas);
    redraw();
    details.then(tiles => {
        if (!tiles || signal.aborted || !picture.isConnected) return;
        try {
            banks = tiles.map((tile, side) => isolateShore(tile, side, shores[id][side][0]));
        } catch {
            return; // Keep the smaller foreground if the device is short on memory.
        }
        redraw();
        picture.parentNode.dispatchEvent(new Event('landmarkchange'));
    });
    image.addEventListener('load', () => {
        if (!picture.isConnected) return;
        redraw();
        picture.parentNode.dispatchEvent(new Event('landmarkchange'));
    }, { signal });
}
