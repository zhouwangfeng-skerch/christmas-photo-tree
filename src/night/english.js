// Hand-lettered centrelines in pen order. Each cubic ends with the nib diameter at that knot.
const first = [
    [125, 98, 4],
    [147, 88, 160, 104, 144, 130, 6],
    [124, 162, 72, 158, 73, 116, 11],
    [74, 76, 127, 27, 166, 27, 5],
    [221, 27, 176, 117, 148, 179, 13],
    [175, 123, 220, 47, 249, 47, 4],
    [278, 47, 225, 170, 223, 176, 13],
    [241, 144, 306, 51, 330, 51, 4],
    [358, 51, 300, 130, 299, 166, 12],
    [298, 194, 318, 199, 341, 193, 3],
];

function r(x, y = 0) {
    return [
        [x + 8, 123+y, x + 14, 93+y, x + 18, 94+y, 7],
        [x + 25, 95+y, x + 16, 114+y, x + 10, 117+y, 6],
        [x + 19, 120+y, x + 31, 121+y, x + 37, 120+y, 5],
        [x + 38, 124+y, x + 18, 147+y, x + 16, 162+y, 11],
        [x + 14, 185+y, x + 36, 171+y, x + 50, 141+y, 5],
    ];
}
const rest = [
    [333, 147, 5],
    [350, 144, 375, 127, 373, 115, 6],
    [372, 101, 349, 114, 338, 132, 10],
    [330, 144, 325, 163, 337, 171, 10],
    [348, 179, 367, 168, 380, 141, 5],
    ...r(380), ...r(430, 1),
    [488, 128, 494, 112, 500, 112, 8],
    [496, 119, 479, 149, 477, 162, 11],
    [474, 188, 502, 169, 520, 135, 5],
    [526, 124, 531, 113, 535, 113, 9],
    [518, 151, 498, 200, 472, 218, 12],
    [452, 232, 424, 229, 438, 210, 6],
    [455, 186, 528, 205, 549, 145, 4],
];
const capital = [
    [615, 26, 3.5],
    [600, 80, 631, 131, 696, 113, 5],
    [763, 94, 729, 10, 669, 37, 7],
    [602, 64, 579, 138, 602, 174, 14],
    [625, 209, 680, 199, 716, 145, 4],
];
const christmas = [
    [707, 158, 3],
    [740, 118, 765, 62, 786, 62, 5],
    [759, 104, 738, 151, 726, 175, 12],
    [743, 143, 780, 106, 788, 116, 6],
    [791, 123, 765, 150, 767, 165, 11],
    [770, 185, 792, 170, 805, 141, 5],
    ...r(805),
    [860, 130, 867, 118, 868, 113, 8],
    [874, 119, 849, 146, 849, 162, 11],
    [848, 171, 852, 174, 856, 174, 6],
    [873, 174, 884, 139, 898, 118, 4],
    [903, 111, 912, 99, 921, 104, 5],
    [914, 98, 903, 107, 906, 122, 8],
    [909, 135, 917, 149, 910, 161, 12],
    [901, 180, 876, 179, 882, 153, 6],
    [876, 169, 887, 178, 899, 177, 4],
    [917, 176, 927, 160, 932, 151, 4],
    [946, 125, 964, 76, 973, 75, 6],
    [963, 91, 938, 141, 937, 160, 12],
    [936, 181, 955, 179, 972, 147, 5],
    [978, 136, 989, 114, 996, 114, 8],
    [993, 122, 968, 163, 965, 173, 11],
    [980, 150, 1011, 111, 1021, 116, 5],
    [1028, 120, 1001, 159, 999, 172, 11],
    [1012, 151, 1048, 110, 1058, 117, 5],
    [1064, 121, 1033, 154, 1037, 166, 11],
    [1041, 183, 1062, 169, 1075, 141, 5],
];
const ending = [
    [1127, 119, 4],
    [1123, 98, 1090, 113, 1078, 133, 9],
    [1064, 155, 1065, 175, 1078, 173, 10],
    [1096, 171, 1119, 126, 1125, 125, 5],
    [1113, 145, 1098, 172, 1113, 173, 11],
    [1131, 174, 1147, 121, 1161, 107, 5],
    [1166, 102, 1175, 102, 1177, 105, 5],
    [1166, 100, 1160, 112, 1164, 125, 9],
    [1168, 138, 1176, 151, 1167, 165, 12],
    [1156, 180, 1136, 176, 1139, 155, 6],
    [1133, 173, 1154, 183, 1174, 170, 4],
    [1190, 159, 1217, 134, 1219, 151, 4],
    [1224, 176, 1100, 220, 964, 204, 2],
];
const dot = [[875, 90, 10], [877, 89, 879, 87, 879, 86, 11]];
const cross = [[930, 109, 3], [942, 104, 977, 105, 995, 101, 5]];

function outline(stroke) {
    let [x, y, pressure] = stroke[0];
    const samples = [{ x, y, radius: pressure * .5, along: 0 }];
    let length = 0;
    for (const [ax, ay, bx, by, cx, cy, end] of stroke.slice(1)) {
        const count = Math.ceil((Math.hypot(x-ax, y-ay) + Math.hypot(ax-bx, ay-by) + Math.hypot(bx-cx, by-cy)) / 2.3);
        for (let i = 1; i <= count; i++) {
            const t = i / count, q = 1 - t;
            const px = x*q*q*q + 3*ax*t*q*q + 3*bx*t*t*q + cx*t*t*t;
            const py = y*q*q*q + 3*ay*t*q*q + 3*by*t*t*q + cy*t*t*t;
            const last = samples.at(-1);
            length += Math.hypot(px-last.x, py-last.y);
            samples.push({ x: px, y: py, radius: (pressure + (end-pressure)*t) * .5, along: length });
        }
        x = cx;
        y = cy;
        pressure = end;
    }
    const edges = [];
    samples.forEach((p, i) => {
        const a = samples[i-1] || p, b = samples[i+1] || p;
        const direction = Math.atan2(b.y-a.y, b.x-a.x);
        const incoming = i === 0 ? direction : Math.atan2(p.y-a.y,p.x-a.x);
        const outgoing = i === samples.length-1 ? direction : Math.atan2(b.y-p.y,b.x-p.x);
        const delta = outgoing - incoming;
        const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
        const steps = Math.ceil(Math.abs(turn)*3) || 1;
        const radius = p.radius * (1 - Math.max(0, -Math.sin(direction)) * Math.min(1, Math.max(0,Math.cos(direction)) * 2) * .36);
        for (let j = 0; j < steps; j++) {
            const angle = steps === 1 ? direction : incoming + turn * j / (steps - 1);
            const dx = -Math.sin(angle)*radius, dy = Math.cos(angle)*radius;
            edges.push({
                l: (p.x+dx).toFixed(2) + ' ' + (p.y+dy).toFixed(2),
                r: (p.x-dx).toFixed(2) + ' ' + (p.y-dy).toFixed(2),
                radius,
                along: p.along
            });
        }
    });
    const left = edges.map(p => p.l), right = edges.map(p => p.r).reverse();
    return {
        length,
        point(distance) {
            let a = 0, b = samples.length - 1;
            while (b - a > 1) {
                const middle = (a + b) >> 1;
                if (samples[middle].along < distance) a = middle;
                else b = middle;
            }
            const from = samples[a], to = samples[b];
            const t = (distance - from.along) / (to.along - from.along || 1);
            return [from.x + t * (to.x - from.x), from.y + t * (to.y - from.y)];
        },
        render(distance) {
            if (distance <= 0) return '';
            let i = edges.length - 1;
            while (i > 1 && edges[i].along > distance) i--;
            const r = edges[i].radius;
            const end = edges[0].radius;
            return 'M' + left.slice(0, i+1).join('L') + 'A' + r + ' ' + r + ' 0 0 0 ' +
                right.slice(edges.length-1-i).join('L') + 'A' + end + ' ' + end + ' 0 0 0 ' + left[0] + 'Z';
        }
    };
}

// Pause between words, then dot the i and cross the t before the final swash.
export const createHolidayScript = () => [
    [first, .09], [rest, .26], [capital, .07], [christmas, .14],
    [dot, .08], [cross, .11], [ending, 0]
].map(([points, pause]) => ({ ...outline(points), pause }));
