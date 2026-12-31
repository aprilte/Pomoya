export function playlistId(input) {
    const text = input.trim();
    const valid = /^[\w-]{10,100}$/;
    if (valid.test(text)) return text;
    let url;
    try { url = new URL(text); }
    catch { return null; }
    if (!["https:", "http:"].includes(url.protocol) ||
        !["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(url.hostname)) return null;
    const id = url.searchParams.get("list");
    return id && valid.test(id) ? id : null;
}

export function youtubeVideoId(input) {
    let url;
    try { url = new URL(input.trim()); }
    catch { return null; }
    if (!["https:", "http:"].includes(url.protocol)) return null;

    let id;
    if (url.hostname === "youtu.be") {
        id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
    } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(url.hostname)) {
        id = url.pathname === "/watch" ? url.searchParams.get("v")
            : /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export function skyColor(pixels) {
    const bins = Array.from({ length: 12 }, () => ({ weight: 0, rgb: [0, 0, 0] }));
    let light = 0, count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
        const max = Math.max(r, g, b), min = Math.min(r, g, b), chroma = max - min;
        if (pixels[i + 3] < 128) continue;
        light += (r + g + b) / 3;
        count++;
        if (chroma < 18 || max < 36 || min > 232) continue;
        const sector = max === r ? (g - b) / chroma : max === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma;
        const bin = bins[(Math.round(sector * 2) + 12) % 12];
        bin.weight += chroma;
        bin.rgb[0] += r * chroma;
        bin.rgb[1] += g * chroma;
        bin.rgb[2] += b * chroma;
    }
    const best = bins.reduce((a, b) => a.weight >= b.weight ? a : b);
    const rgb = best.weight ? best.rgb.map(c => c / best.weight) : Array(3).fill(light / Math.max(1, count));
    return `rgb(${rgb.map(c => Math.round(c * .78 + 44)).join(", ")})`;
}
