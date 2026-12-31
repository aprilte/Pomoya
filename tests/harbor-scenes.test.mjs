import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { setupHarborScenes } from "../wwwroot/js/harbor-scenes.js";

test("background changes infrequently, never repeats, and retains the old scene on load failure", async () => {
    const urls = [];
    const layers = [true, false].map(visible => ({
        href: "/images/harbor.svg",
        classList: {
            visible,
            add() { this.visible = true; },
            remove() { this.visible = false; }
        },
        getAttribute() { return this.href; },
        setAttribute(_, value) { this.href = value; }
    }));
    let tick, interval, pending;
    globalThis.document = {
        baseURI: "https://pomoya.example/sub/",
        querySelector: selector => selector === "#harbor-scene" ? layers[0] : layers[1]
    };
    globalThis.window = { setInterval: (callback, delay) => { tick = callback; interval = delay; } };
    globalThis.Image = class {
        constructor() { pending = this; }
        set src(value) { urls.push(value); }
    };
    const random = Math.random;
    Math.random = () => 0;
    try {
        setupHarborScenes();
        assert.equal(interval, 15 * 60 * 1000);
        tick();
        assert.match(urls[0], /harbor-town\.svg$/);
        assert.equal(layers[0].classList.visible, true);
        pending.onload();
        assert.equal(layers[0].classList.visible, false);
        assert.equal(layers[1].classList.visible, true);
        tick();
        assert.match(urls[1], /harbor-lighthouse\.svg$/);
        const warn = console.warn;
        console.warn = () => {};
        try { pending.onerror(); } finally { console.warn = warn; }
        assert.equal(layers[1].classList.visible, true);
    } finally {
        Math.random = random;
    }

    for (const name of ["town", "lighthouse", "cove", "islands", "ferry", "village", "cliffs", "marina"]) {
        await access(new URL(`../wwwroot/images/harbor-${name}.svg`, import.meta.url));
    }
});
