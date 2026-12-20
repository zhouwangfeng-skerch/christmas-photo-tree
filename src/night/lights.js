// Additive light sprites. The two renderers share the same 3D projection and animation.
function webgl(canvas, gl) {
    const program = gl.createProgram();
    function shader(type, source) {
        const item = gl.createShader(type);
        gl.shaderSource(item, source);
        gl.compileShader(item);
        if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) {
            const error = Error(gl.getShaderInfoLog(item));
            gl.deleteShader(item);
            gl.deleteProgram(program);
            throw error;
        }
        gl.attachShader(program, item);
        gl.deleteShader(item);
    }
    shader(gl.VERTEX_SHADER, `
        attribute vec4 point;
        attribute vec3 colour;
        uniform vec2 scale;
        uniform float ratio;
        varying vec3 light;
        varying float haze;
        void main() {
            gl_Position = vec4(point.xy * scale + vec2(-1., 1.), 0., 1.);
            gl_PointSize = max(2., point.z * ratio);
            light = colour;
            haze = point.w;
        }
    `);
    shader(gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying vec3 light;
        varying float haze;
        void main() {
            vec2 p = gl_PointCoord * 2. - 1.;
            float d = dot(p,p);
            float alpha = max(0., 1. - d);
            float core = (1. - smoothstep(0.014, 0.086, d)) * .88 + .22 * alpha * alpha / (1. + 20. * d);
            float glow = alpha * alpha / (1. + 6. * d);
            gl_FragColor = vec4(light * mix(core, glow, haze), 1.);
        }
    `);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const error = Error(gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        throw error;
    }
    gl.useProgram(program);
    const scale = gl.getUniformLocation(program, 'scale');
    const ratio = gl.getUniformLocation(program, 'ratio');
    const data = new Float32Array(32000 * 7);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const [name, size, offset] of [['point', 4, 0], ['colour', 3, 16]]) {
        const loc = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    let n = 0;
    return {
        particleStep: 1,
        resize(w, h, dpr) {
            gl.uniform2f(scale, 2 / w, -2 / h);
            gl.uniform1f(ratio, dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
        },
        draw(x, y, diameter, rgb, power, haze = 0) {
            if (power < .01 || n >= data.length) return;
            data[n++] = x;
            data[n++] = y;
            data[n++] = diameter;
            data[n++] = haze;
            data[n++] = rgb[0] * power;
            data[n++] = rgb[1] * power;
            data[n++] = rgb[2] * power;
        },
        finish() {
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n));
            gl.drawArrays(gl.POINTS, 0, n / 7);
            n = 0;
        },
        dispose() {
            // React can immediately re-use this canvas. Keep its context alive.
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            gl.useProgram(null);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
        }
    };
}

function canvas2D(canvas) {
    const ctx = canvas.getContext('2d');
    const sprites = [new Map(), new Map()];
    function sprite(rgb, haze) {
        const image = document.createElement('canvas');
        image.width = image.height = 64;
        const c = image.getContext('2d');
        const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        const colour = rgb.map(v => Math.round(v * 255)).join(',');
        const profile = haze ? [[0, 1], [.3, .54], [.6, .13], [1, 0]]
            : [[0, 1], [.12, 1], [.22, .6], [.29, .08], [.5, .02], [1, 0]];
        for (const [r, a] of profile) gradient.addColorStop(r, 'rgba(' + colour + ',' + a + ')');
        c.fillStyle = gradient;
        c.fillRect(0, 0, 64, 64);
        sprites[haze].set(rgb, image);
        return image;
    }
    return {
        // Each sprite is a separate drawImage in the fallback renderer.
        particleStep: 3,
        resize(w, h, dpr) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.globalCompositeOperation = 'lighter';
            ctx.imageSmoothingQuality = 'low';
        },
        draw(x, y, diameter, rgb, power, haze = 0) {
            if (power < .01) return;
            const image = sprites[haze].get(rgb) || sprite(rgb, haze);
            ctx.globalAlpha = Math.min(1, power);
            ctx.drawImage(image, x - diameter / 2, y - diameter / 2, diameter, diameter);
        },
        clear() { ctx.clearRect(0, 0, canvas.width, canvas.height) },
        finish() {},
        dispose() {
            for (const cache of sprites) cache.clear();
        }
    };
}

export function createLights(canvas) {
    let gl;
    try {
        gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
        if (gl) return webgl(canvas, gl);
    } catch {
        if (gl) {
            // A canvas that has acquired WebGL cannot switch to 2D. Keep the React
            // element mounted and remove the temporary drawing layer on dispose.
            const fallback = canvas.cloneNode();
            fallback.removeAttribute('id');
            canvas.after(fallback);
            const renderer = canvas2D(fallback);
            const visibility = canvas.style.visibility;
            canvas.style.visibility = 'hidden';
            return {
                ...renderer,
                resize(w, h, dpr) {
                    fallback.width = Math.round(w * dpr);
                    fallback.height = Math.round(h * dpr);
                    renderer.resize(w, h, dpr);
                },
                dispose() {
                    renderer.dispose();
                    fallback.remove();
                    canvas.style.visibility = visibility;
                }
            };
        }
    }
    return canvas2D(canvas);
}
