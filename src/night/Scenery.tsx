// The scene modules own the canvas buffers, city list and handwritten SVG paths.
export function Backdrop({ dispersed }: { dispersed: boolean }) {
    return <>
        <svg className="symbols" width="0" height="0" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
            <symbol id="hangzhou" viewBox="0 0 52 52">
                <path d="M25 2v6M23.5 5h3M25 7q-6 7-12 5 3 3 12 3t12-3Q31 14 25 7ZM18 15v3m14-3v3m-13-1q-6 4-9 2 4 4 15 4t15-4q-3 2-9-2M17 23v3m16-3v3m-16-1q-5 4-9 2 4 4 17 4t17-4q-4 2-9-2M16 31v6m18-6v6M23 37v-2a2 2 0 0 1 4 0v2M12 38h26M25 18v2m0 6v2"/>
                <path d="M2 42q7-3 14 0t14 0 14 0l5 1M9 46q4-1 10 1t12 0 11-1"/>
                <path fill="currentColor" stroke="none" d="M41 4q.4 4 4 4-3.6 0-4 4-.4-4-4-4 3.6 0 4-4"/>
            </symbol>
            <symbol id="beijing" viewBox="0 0 52 52">
                <path d="M26 3v4m-9-2c1 4 17 4 18 0M21 8Q16 17 7 14q2 4 9 4h20q7 0 9-4-9 3-14-6M23 10l-3 5m9-5 3 5M14 18v4m24-4v4M20 20v2m6-2v2m6-2v2"/>
                <path d="M14 21Q9 25 3 23q4 5 9 5h28q5 0 9-5-6 2-11-2M14 24h24M10 28v8m32-8v8M15 29v7m22-7v7M22 36v-4h8v4M4 36h44M7 36l-2 9m40-9 2 9M2 46h48M20 46v-2a6 5 0 0 1 12 0v2"/>
            </symbol>
            <symbol id="shanghai" viewBox="0 0 52 52">
                <circle cx="16" cy="15" r="4.4"/><circle cx="16" cy="31.5" r="6.5"/>
                <path d="M16 2v8m-2 0V7h4v3m-4 10v5m4-5v5m-6 12-5 8m13-8 5 8m-11-7-2 7m6-7 2 7M10 31.5h12M30 45V14l10-6 2 37M33.5 18l2.5 23m1-26 1 11m5 1 4 3v15M2 45h48M10 49h31"/>
            </symbol>
            <symbol id="guangzhou" viewBox="0 0 52 52">
                <path d="M27 1v9m-3-4h6M20 12q7 11-2 32m15-32q-8 11 1 32M20 12q4-3 13 0-5 4-13 0ZM21 14l12 30m-2-30L19 44m5-22h5m-6 7h7m-9 8h11"/>
                <path d="M5 43V28h7v15m-7-10h7m25 10V32l8-5v16M2 44h48M10 48h32"/>
            </symbol>
            <symbol id="shenzhen" viewBox="0 0 52 52">
                <path d="M3 44h47M8 44l1.5-29L15 3l5.5 12L22 44m-6.8-40L13 19v25M16 8l1.5 11v25M5 44V25h3m17 19v-9q0-10 4-14l1 3"/>
                <circle cx="38" cy="29" r="10.5"/><circle cx="38" cy="29" r="1.6"/>
                <path d="m33 44 5-13 5 13m-5-25v8m-9 2h7m4 0h8m-17-7 14 14m0-14L31 36M9 48h34"/>
            </symbol>
            <symbol id="arctic" viewBox="0 0 52 52">
                <path d="M4 32q11-22 23-14c8 5 18-2 20-12M9 32q10-15 18-10c9 5 18-1 21-10M12 22v-8m5 5V8m5 9V5m5 13v-7m5 9v-5m5 3v-7"/>
                <path d="M3 43l12-11 5 5 10-11 8 11 4-4 7 10ZM25 32l5 1 3-3M12 47h29M39 26v6m-3-3h6"/>
            </symbol>
            <symbol id="iceberg" viewBox="0 0 52 52">
                <path d="M2 39h48M6 39l-2-8 7-7 4-9 8-3 4 10 7 4 3-3 10 8-2 8M11 24l7 3 5-15m-8 27 3-12 5 6 4-11m3 17 4-13 6 6m-3-9 7 16M4 43h14m6 0h13m5 0h5M11 47h15m6 0h9"/>
                <circle cx="38" cy="11" r="6"/>
            </symbol>
        </svg>
        <div id="lake" aria-hidden="true" />
        <canvas id="aurora" aria-hidden="true" hidden />
        <canvas id="lights" aria-hidden="true" />
        <canvas id="atmosphere" aria-hidden="true" />
        <button id="tree" type="button" aria-pressed={dispersed}
            aria-label={dispersed ? '星光圣诞树，点击聚拢' : '星光圣诞树，点击散开，用左右方向键旋转'} />
    </>;
}

export function Cities() {
    return (
        <div id="cities">
            <button type="button" className="signature" id="city-button" aria-expanded="false" aria-controls="city-list" title="切换城市与风景">
                <svg className="mark" viewBox="0 0 52 52" aria-hidden="true"><use href="#hangzhou"></use></svg>
                <span><span className="place">杭州<span> · 西湖</span></span><small lang="en">HANGZHOU</small></span>
                <svg className="chevron" viewBox="0 0 18 18" aria-hidden="true"><path d="m4 7 5 5 5-5"/></svg>
            </button>
            <nav id="city-list" aria-label="切换城市与风景" hidden></nav>
            <div className="load-error" role="status"></div>
        </div>
    );
}

export function AuroraSwitch() {
    return (
        <button type="button" id="sky-switch" aria-pressed="false" aria-label="开启极光" title="开启极光">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 17c2-6 5-9 10-6s8-1 10-6M3 20c2-5 5-8 9-5s8-1 10-5" />
                <path d="M6 12V8m3 2V4m3 7V7m3 5V9M17 17v4m-2-2h4" />
            </svg>
        </button>
    );
}

export function Greeting({ wish }: { wish: string }) {
    return <>
        <div className={wish ? 'greeting written' : 'greeting'}>
            <h1 aria-label="Merry Christmas">
                <button id="replay" type="button" aria-label="Merry Christmas，重播开场" title="重播开场">
                    <svg id="handwriting" viewBox="62 14 1167 224" aria-hidden="true" data-strokes="0"></svg>
                </button>
            </h1>
            <svg id="divider" viewBox="0 0 280 20" aria-hidden="true">
                <path d="M0 10Q56 8.8 111 10Q60 11.2 0 10M280 10Q224 8.8 169 10Q220 11.2 280 10"/>
                <path d="M140 0Q141 9 149 10Q141 11 140 20Q139 11 131 10Q139 9 140 0M121 6l3 4-3 4-3-4zm38 0 3 4-3 4-3-4z"/>
            </svg>
            {wish && <div className={wish.length > 18 ? 'wish-line long' : 'wish-line'}>{wish}</div>}
        </div>
        <button type="button" id="skip">跳过开场<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 6 6 6-6 6m8-12 6 6-6 6"/></svg></button>
    </>;
}
