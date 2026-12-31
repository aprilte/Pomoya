import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";

test("a playing-track change starts a fresh eight-second fade from the currently visible color", async () => {
    const elements = new Map();
    function element(id) {
        if (!elements.has(id)) elements.set(id, Object.assign(new EventTarget(), { dataset: {}, style: {}, replaceChildren() {} }));
        return elements.get(id);
    }
    let visible = "rgb(112, 171, 211)";
    let activeId, events, sampledPixels;
    const fades = [];
    element("#sky-tint").animate = (frames, options) => {
        const fade = { frames, options, cancelled: false, cancel() { this.cancelled = true; } };
        fades.push(fade);
        return fade;
    };
    const thumbnails = { aaaaaaaaaaa: [200, 30, 20, 255], bbbbbbbbbbb: [50, 180, 90, 255] };
    const requested = [];
    Object.assign(globalThis, {
        location: { origin: "https://pomoya.invalid" },
        getComputedStyle: () => ({ fill: visible }),
        document: {
            querySelector: element, querySelectorAll: () => [],
            createElement: tag => tag !== "canvas" ? {} : { getContext: () => ({
                drawImage(bitmap) { sampledPixels = bitmap.pixels; },
                getImageData: () => ({ data: sampledPixels })
            }) }
        },
        window: { addEventListener() {}, localStorage: { getItem: () => null }, YT: { PlayerState: { PLAYING: 1 }, Player: class {
            constructor(_, options) { events = options.events; }
            getPlayerState() { return 1; }
            getVideoUrl() { return `https://www.youtube.com/watch?v=${activeId}`; }
        } } },
        fetch: async path => {
            requested.push(path);
            const pixels = thumbnails[path.split("/").pop()];
            assert.ok(pixels);
            return new Response(new Uint8Array(pixels));
        },
        createImageBitmap: async blob => ({ pixels: new Uint8Array(await blob.arrayBuffer()), close() {} })
    });
    element("#playlist").value = "PLabcdefghijk";
    element("#playlist-form").dataset.thumbnailBase = "/api/thumbnails/";
    await import("../wwwroot/js/harbor.js");
    element("#playlist-form").dispatchEvent(new Event("submit", { cancelable: true }));
    await setImmediate();
    activeId = "aaaaaaaaaaa";
    events.onStateChange({ data: 1 });
    await setImmediate();
    // The second video begins while the first animation is between its endpoints.
    visible = "rgb(150, 133, 140)";
    activeId = "bbbbbbbbbbb";
    events.onStateChange({ data: 1 });
    await setImmediate();
    events.onStateChange({ data: 1 });
    await setImmediate();
    assert.deepEqual(requested, ["/api/thumbnails/aaaaaaaaaaa", "/api/thumbnails/bbbbbbbbbbb"]);
    assert.equal(fades.length, 2);
    assert.ok(fades[0].cancelled);
    assert.deepEqual(fades[1].frames, [{ fill: visible }, { fill: "rgb(83, 184, 114)" }]);
    assert.deepEqual(fades.map(fade => fade.options.duration), [8000, 8000]);
});
