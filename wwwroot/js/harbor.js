import { playlistId, skyColor, youtubeVideoId } from "./playlist-colors.js";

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
const videoForm = document.querySelector("#video-form");
const videoInput = document.querySelector("#video-url");
const videoList = document.querySelector("#video-list");
const videoStatus = document.querySelector("#video-status");
const playVideos = document.querySelector("#play-videos");
const storageKey = "pomoya.videos.v1";
let videos = [];
let currentVideo = null;
let usingVideos = false;

function renderVideos() {
    const items = videos.map((id, index) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = `https://www.youtube.com/watch?v=${id}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `動画 ${index + 1} (${id})`;
        const play = document.createElement("button");
        play.type = "button";
        play.className = "reset-button";
        play.textContent = "再生";
        play.setAttribute("aria-label", `動画 ${index + 1} を再生`);
        play.addEventListener("click", () => openPlayer({ video: id }));
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "reset-button";
        remove.textContent = "削除";
        remove.setAttribute("aria-label", `動画 ${index + 1} を削除`);
        remove.addEventListener("click", () => updateVideos(list => list.filter(video => video !== id)));
        item.append(link, " ", play, " ", remove);
        return item;
    });
    videoList.replaceChildren(...items);
    playVideos.disabled = videos.length === 0;
}

function parseVideos(stored) {
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.some(id => typeof id !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(id)) ||
        new Set(parsed).size !== parsed.length) throw new Error("Invalid saved playlist");
    return parsed;
}

function showVideos(next) {
    videos = next;
    if (usingVideos && !videos.includes(currentVideo)) closePlayer();
    renderVideos();
}

async function updateVideos(change) {
    if (!window.navigator?.locks) {
        videoStatus.textContent = "このブラウザーでは安全にリストを保存できません。ブラウザーを更新してください。";
        return false;
    }
    try {
        return await window.navigator.locks.request(storageKey, () => {
            const latest = parseVideos(window.localStorage.getItem(storageKey));
            const next = change(latest);
            if (!next) {
                showVideos(latest);
                videoStatus.textContent = "この動画はすでにリストにあります。";
                return false;
            }
            window.localStorage.setItem(storageKey, JSON.stringify(next));
            showVideos(next);
            videoStatus.textContent = "";
            return true;
        });
    } catch (error) {
        console.warn("Playlist could not be saved:", error);
        videoStatus.textContent = "リストを保存できませんでした。変更は反映されていません。";
        return false;
    }
}

try {
    videos = parseVideos(window.localStorage.getItem(storageKey));
} catch (error) {
    console.warn("Playlist could not be loaded:", error);
    videoStatus.textContent = "保存したリストを読み込めませんでした。";
}
renderVideos();

window.addEventListener("storage", event => {
    if (event.key !== storageKey && event.key !== null) return;
    try {
        showVideos(parseVideos(event.key === null ? null : event.newValue));
    } catch (error) {
        console.warn("Playlist could not be synchronized:", error);
        videoStatus.textContent = "他のタブのリストを読み込めませんでした。";
    }
});

videoForm.addEventListener("submit", async event => {
    event.preventDefault();
    const id = youtubeVideoId(videoInput.value);
    if (!id) {
        videoStatus.textContent = "YouTube動画のURLを入力してください。";
        return;
    }
    if (await updateVideos(list => list.includes(id) ? null : [...list, id])) videoInput.value = "";
});

playVideos.addEventListener("click", () => {
    if (videos.length) openPlayer({ video: videos[0] });
});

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
    currentVideo = null;
    usingVideos = false;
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

async function openPlayer({ video, playlist }) {
    closePlayer();
    usingVideos = Boolean(video);
    currentVideo = video || null;
    const token = generation;
    region.hidden = false;
    playerStatus.textContent = "YouTubeプレイヤーを読み込み中…";
    try {
        const yt = await loadApi();
        if (token !== generation) return;
        const mount = document.createElement("div");
        document.querySelector("#player-slot").replaceChildren(mount);
        function advance(message) {
            const nextIndex = videos.indexOf(currentVideo) + 1;
            if (nextIndex > 0 && nextIndex < videos.length) {
                currentVideo = videos[nextIndex];
                playerStatus.textContent = message;
                player.loadVideoById(currentVideo);
            } else {
                playerStatus.textContent = message + "リストの再生が終了しました。";
            }
        }
        player = new yt.Player(mount, {
            width: "100%", height: "250",
            playerVars: {
                ...(playlist ? { listType: "playlist", list: playlist } : {}),
                playsinline: 1, origin: location.origin
            },
            events: {
                onReady: ({ target } = {}) => {
                    if (token !== generation) return;
                    if (video) {
                        target.loadVideoById(video);
                        playerStatus.textContent = "動画を読み込み中…";
                    } else {
                        playerStatus.textContent = "プレイヤーの再生ボタンで音楽を開始できます。";
                    }
                    poll = window.setInterval(syncTrack, 1500);
                },
                onStateChange: ({ data }) => {
                    if (token !== generation) return;
                    if (usingVideos && data === yt.PlayerState.ENDED) {
                        advance("");
                        return;
                    }
                    if (data !== yt.PlayerState.PLAYING) return;
                    playerStatus.textContent = "プレイリスト再生中";
                    syncTrack();
                },
                onError: ({ data }) => {
                    if (token !== generation) return;
                    if (usingVideos) advance(`動画を再生できません（${data}）。`);
                    else playerStatus.textContent = `YouTubeで再生できません（${data}）。公開・埋め込み可能なプレイリストを選んでください。`;
                },
                onAutoplayBlocked: () => {
                    if (token === generation) playerStatus.textContent = "自動再生がブロックされました。プレイヤーの再生ボタンを押してください。";
                }
            }
        });
    } catch (error) {
        if (token !== generation) return;
        closePlayer();
        playerStatus.textContent = error.message;
    }
}

form.addEventListener("submit", event => {
    event.preventDefault();
    const id = playlistId(document.querySelector("#playlist").value);
    if (!id) {
        playerStatus.textContent = "list= を含むYouTubeのURLか、公開プレイリストのIDを入力してください。";
        return;
    }
    openPlayer({ playlist: id });
});
