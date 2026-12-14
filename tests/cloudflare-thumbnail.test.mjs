import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/api/thumbnails/[videoId].js", import.meta.url), "utf8");
const { onRequest } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("rejects malformed video IDs without contacting YouTube", async t => {
    const fetch = t.mock.method(globalThis, "fetch");
    const response = await onRequest({
        request: new Request("https://pomoya.example/api/thumbnails/not-an-id"),
        params: { videoId: "not-an-id" }
    });

    assert.equal(response.status, 400);
    assert.equal(fetch.mock.callCount(), 0);
});

test("returns a valid thumbnail with a one-hour cache policy", async t => {
    const image = new Uint8Array([0xff, 0xd8, 0xff]);
    t.mock.method(globalThis, "fetch", async () => new Response(image, {
        headers: { "Content-Type": "image/jpeg" }
    }));

    const response = await onRequest({
        request: new Request("https://pomoya.example/api/thumbnails/abcdefghijk"),
        params: { videoId: "abcdefghijk" }
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/jpeg");
    assert.equal(response.headers.get("cache-control"), "public, max-age=3600");
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), image);
});

test("rejects an oversized thumbnail", async t => {
    t.mock.method(globalThis, "fetch", async () => new Response(new Uint8Array(512 * 1024 + 1), {
        headers: { "Content-Type": "image/jpeg" }
    }));

    const response = await onRequest({
        request: new Request("https://pomoya.example/api/thumbnails/abcdefghijk"),
        params: { videoId: "abcdefghijk" }
    });

    assert.equal(response.status, 502);
});
