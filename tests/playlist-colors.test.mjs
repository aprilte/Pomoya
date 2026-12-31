import assert from "node:assert/strict";
import test from "node:test";
import { playlistId, skyColor, youtubeVideoId } from "../wwwroot/js/playlist-colors.js";

test("accepts supported YouTube video URLs and rejects malformed or unrelated links", () => {
    const id = "M7lc1UVf-VE";
    for (const url of [
        `https://www.youtube.com/watch?v=${id}&list=PLabcdefghijk`,
        `https://youtu.be/${id}?t=5`,
        `https://m.youtube.com/shorts/${id}`,
        `https://www.youtube.com/embed/${id}`,
        `https://www.youtube.com/live/${id}`
    ]) assert.equal(youtubeVideoId(url), id);
    for (const url of [
        `https://youtube.com.evil.example/watch?v=${id}`,
        `https://youtube.com/playlist?list=${id}`,
        `https://youtu.be/${id}/extra`,
        "https://youtube.com/watch?v=short",
        `javascript://youtube.com/watch?v=${id}`
    ]) assert.equal(youtubeVideoId(url), null);
});

test("accepts a playlist from a watch link but not a different host or a video-only link", () => {
    const id = "PLabcdefghijk";
    assert.equal(playlistId(`https://www.youtube.com/watch?v=M7lc1UVf-VE&list=${id}`), id);
    assert.equal(playlistId(` ${id} `), id);
    assert.equal(playlistId(`https://example.com/playlist?list=${id}`), null);
    assert.equal(playlistId("https://youtu.be/M7lc1UVf-VE"), null);
});

test("letterboxing and white text do not overwhelm the colored subject", () => {
    const colors = [[0, 0, 0], [255, 255, 255], [0, 0, 0], [205, 56, 20], [220, 65, 27], [25, 155, 181]];
    const [r, g, b] = skyColor(colors.flatMap(rgb => [...rgb, 255])).match(/\d+/g).map(Number);
    assert.ok(r > g + 60 && r > b + 60);
});

test("a monochrome thumbnail yields a neutral sky rather than an invented hue", () => {
    const [r, g, b] = skyColor([43, 43, 43, 255, 178, 178, 178, 255]).match(/\d+/g);
    assert.equal(r, g);
    assert.equal(g, b);
});
