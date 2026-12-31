import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";

test("custom videos persist, play in order, and can be removed", async () => {
    class Element extends EventTarget {
        constructor() { super(); this.dataset = {}; this.style = {}; this.children = []; this.value = ""; }
        replaceChildren(...children) { this.children = children; }
        append(...children) { this.children.push(...children); }
        setAttribute() {}
        click() { this.dispatchEvent(new Event("click")); }
    }
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, new Element());
        return elements.get(id);
    };
    const stored = new Map();
    const listeners = new Map();
    let options, instance;
    class Player {
        constructor(_, config) { options = config; instance = this; }
        loadVideoById(id) { this.loaded = id; }
        destroy() { this.destroyed = true; }
    }
    Object.assign(globalThis, {
        location: { origin: "https://pomoya.invalid" },
        document: { querySelector: element, querySelectorAll: () => [], createElement: () => new Element() },
        window: {
            addEventListener: (name, handler) => listeners.set(name, handler),
            navigator: { locks: { request: async (_, action) => action() } },
            localStorage: {
                getItem: key => stored.get(key) ?? null,
                setItem: (key, value) => stored.set(key, value)
            },
            YT: { Player, PlayerState: { ENDED: 0, PLAYING: 1 } },
            setInterval: () => 1
        }
    });
    await import("../wwwroot/js/harbor.js");
    const form = element("#video-form");
    const input = element("#video-url");
    for (const id of ["aaaaaaaaaaa", "bbbbbbbbbbb"]) {
        input.value = `https://youtu.be/${id}`;
        form.dispatchEvent(new Event("submit", { cancelable: true }));
        await setImmediate();
    }
    assert.deepEqual(JSON.parse(stored.get("pomoya.videos.v1")), ["aaaaaaaaaaa", "bbbbbbbbbbb"]);
    assert.equal(element("#video-list").children.length, 2);
    input.value = "https://youtu.be/aaaaaaaaaaa";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await setImmediate();
    assert.equal(element("#video-list").children.length, 2);

    stored.set("pomoya.videos.v1", JSON.stringify(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]));
    input.value = "https://youtu.be/ddddddddddd";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await setImmediate();
    assert.deepEqual(JSON.parse(stored.get("pomoya.videos.v1")),
        ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "ddddddddddd"]);

    element("#play-videos").click();
    await setImmediate();
    options.events.onReady({ target: instance });
    assert.equal(instance.loaded, "aaaaaaaaaaa");
    options.events.onAutoplayBlocked();
    assert.match(element("#player-status").textContent, /ブロック/);
    options.events.onStateChange({ data: 0 });
    assert.equal(instance.loaded, "bbbbbbbbbbb");
    options.events.onError({ data: 150 });
    assert.equal(instance.loaded, "ccccccccccc");
    options.events.onError({ data: 150 });
    assert.equal(instance.loaded, "ddddddddddd");
    options.events.onError({ data: 150 });
    assert.match(element("#player-status").textContent, /終了/);
    listeners.get("storage")({ key: "pomoya.videos.v1", newValue: JSON.stringify(["aaaaaaaaaaa", "bbbbbbbbbbb"]) });
    assert.ok(instance.destroyed);
    assert.equal(element("#video-list").children.length, 2);

    element("#play-videos").click();
    await setImmediate();
    options.events.onReady({ target: instance });
    options.events.onStateChange({ data: 0 });
    assert.equal(instance.loaded, "bbbbbbbbbbb");
    options.events.onStateChange({ data: 0 });
    assert.match(element("#player-status").textContent, /終了/);

    element("#video-list").children[1].children[4].click();
    await setImmediate();
    assert.ok(instance.destroyed);
    assert.deepEqual(JSON.parse(stored.get("pomoya.videos.v1")), ["aaaaaaaaaaa", "ccccccccccc", "ddddddddddd"]);

    delete window.navigator.locks;
    input.value = "https://youtu.be/eeeeeeeeeee";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await setImmediate();
    assert.match(element("#video-status").textContent, /安全にリストを保存できません/);
    assert.equal(input.value, "https://youtu.be/eeeeeeeeeee");
    assert.deepEqual(JSON.parse(stored.get("pomoya.videos.v1")), ["aaaaaaaaaaa", "ccccccccccc", "ddddddddddd"]);
});
