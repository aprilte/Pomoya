import { playlistId, skyColor } from "./playlist-colors.js";

const tint = document.querySelector("#sky-tint");
const moodColors = { 穏やか: "#70abd3", やる気: "#e9ae82", おつかれ: "#a69bbc" };
let mood = moodColors.穏やか;
let animation;
function changeSky(color) {
    // Sample the visible color first: even a reversal mid-fade gets a full eight seconds.
    const from = getComputedStyle(tint).fill;
    animation?.cancel();
    tint.style.fill = color;
    animation = tint.animate([{ fill: from }, { fill: color }], { duration: 8000, easing: "ease-in-out" });
}

const form = document.querySelector("#playlist-form");
const region = document.querySelector("#player-region");
const playerStatus = document.querySelector("#player-status");
const colorStatus = document.querySelector("#color-status");
let apiReady;
let player, poll, track, trackColor;
let generation = 0;

function loadApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!apiReady) {
        apiReady = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            function fail() {
                clearTimeout(timeout);
                script.remove();
                reject(new Error("YouTubeに接続できません。通信環境を確認して、もう一度開いてください。"));
            }
            const timeout = setTimeout(fail, 15000);
            window.onYouTubeIframeAPIReady = () => {
                clearTimeout(timeout);
                resolve(window.YT);
            };
            script.onerror = fail;
            script.src = "https://www.youtube.com/iframe_api";
            document.head.append(script);
        }).catch(error => { apiReady = null; throw error; });
    }
    return apiReady;
}

function videoId() {
    const url = player?.getVideoUrl?.();
    const playing = url && new URL(url).searchParams.get("v");
    return playing || player?.getPlaylist?.()?.[player.getPlaylistIndex?.()];
}

let pendingImage;
async function syncTrack() {
    if (player?.getPlayerState?.() !== window.YT?.PlayerState.PLAYING) return;
    const id = videoId();
    if (!id || !/^[\w-]{11}$/.test(id) || id === track) return;
    track = id;
    pendingImage?.abort();
    const request = new AbortController();
    pendingImage = request;
    const current = () => !request.signal.aborted && track === id && videoId() === id;
    colorStatus.textContent = "サムネイルの色を読み取り中…";
    try {
        const response = await fetch(form.dataset.thumbnailBase + id, { signal: request.signal });
        if (!response.ok) throw new Error(`Thumbnail: HTTP ${response.status}`);
        const bitmap = await createImageBitmap(await response.blob());
        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 18;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        try { ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); }
        finally { bitmap.close(); }
        if (!current()) return;
        trackColor = skyColor(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
        changeSky(trackColor);
        colorStatus.textContent = "再生中の動画の色を空に映しています。";
    } catch (error) {
        if (!current()) return;
        console.warn("Thumbnail color unavailable:", error);
        colorStatus.textContent = "サムネイルを取得できないため、空の色を維持します。再生はそのまま続きます。";
    }
}

function closePlayer() {
    generation++;
    clearInterval(poll);
    pendingImage?.abort();
    player?.destroy();
    player = null;
    track = null;
    if (trackColor) changeSky(mood);
    trackColor = null;
    region.hidden = true;
    document.querySelector("#player-slot").replaceChildren();
    playerStatus.textContent = "";
    colorStatus.textContent = "";
}

document.querySelector("#close-player").addEventListener("click", closePlayer);
document.querySelectorAll(".feeling-button").forEach(button => button.addEventListener("click", () => {
    mood = moodColors[button.dataset.feeling];
    if (!trackColor) changeSky(mood);
}));

form.addEventListener("submit", async event => {
    event.preventDefault();
    const id = playlistId(document.querySelector("#playlist").value);
    if (!id) {
        playerStatus.textContent = "list= を含むYouTubeのURLか、公開プレイリストのIDを入力してください。";
        return;
    }
    closePlayer();
    const token = generation;
    region.hidden = false;
    playerStatus.textContent = "YouTubeプレイヤーを読み込み中…";
    try {
        const yt = await loadApi();
        if (token !== generation) return;
        const mount = document.createElement("div");
        document.querySelector("#player-slot").replaceChildren(mount);
        player = new yt.Player(mount, {
            width: "100%", height: "250",
            playerVars: { listType: "playlist", list: id, playsinline: 1, origin: location.origin },
            events: {
                onReady: () => {
                    if (token !== generation) return;
                    playerStatus.textContent = "プレイヤーの再生ボタンで音楽を開始できます。";
                    poll = window.setInterval(syncTrack, 1500);
                },
                onStateChange: ({ data }) => {
                    if (token !== generation || data !== yt.PlayerState.PLAYING) return;
                    playerStatus.textContent = "プレイリスト再生中";
                    syncTrack();
                },
                onError: ({ data }) => {
                    if (token !== generation) return;
                    playerStatus.textContent = `YouTubeで再生できません（${data}）。公開・埋め込み可能なプレイリストを選んでください。`;
                }
            }
        });
    } catch (error) {
        if (token !== generation) return;
        closePlayer();
        playerStatus.textContent = error.message;
    }
});
