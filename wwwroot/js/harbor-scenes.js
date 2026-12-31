const scenes = [
    "harbor.svg", "harbor-town.svg", "harbor-lighthouse.svg", "harbor-cove.svg",
    "harbor-islands.svg", "harbor-ferry.svg", "harbor-village.svg",
    "harbor-cliffs.svg", "harbor-marina.svg"
];

export function setupHarborScenes() {
    let active = document.querySelector("#harbor-scene");
    let next = document.querySelector("#harbor-next");
    const base = new URL(active.getAttribute("href"), document.baseURI);
    let current = 0;
    let loading = false;

    window.setInterval(() => {
        if (loading) return;
        const offset = 1 + Math.floor(Math.random() * (scenes.length - 1));
        const index = (current + offset) % scenes.length;
        const url = new URL(scenes[index], base).href;
        const image = new Image();
        loading = true;
        image.onload = () => {
            next.setAttribute("href", url);
            next.classList.add("is-visible");
            active.classList.remove("is-visible");
            [active, next] = [next, active];
            current = index;
            loading = false;
        };
        image.onerror = () => {
            loading = false;
            console.warn("Harbor background could not be loaded:", url);
        };
        image.src = url;
    }, 15 * 60 * 1000);
}
