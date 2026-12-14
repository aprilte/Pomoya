export function setupPip(readTimer, toggleTimer) {
    const button = document.querySelector("#pip-button");
    const status = document.querySelector("#pip-status");
    const docPip = window.documentPictureInPicture;
    const supportsVideo = document.pictureInPictureEnabled && HTMLCanvasElement.prototype.captureStream;
    if (!docPip && !supportsVideo) {
        button.disabled = true;
        status.textContent = "このブラウザーではPiP表示を利用できません。";
        return;
    }

    let close, dispose;
    function reset() {
        dispose?.();
        dispose = null;
        close = null;
        button.textContent = "PiPで表示";
    }

    async function openDocument() {
        const win = await docPip.requestWindow({ width: 300, height: 190 });
        const doc = win.document;
        doc.title = "Pomoya タイマー";
        doc.documentElement.lang = "ja";
        const css = doc.createElement("link");
        css.rel = "stylesheet";
        css.href = document.querySelector('link[rel="stylesheet"]').href;
        doc.head.append(css);
        doc.body.className = "pip-view";
        const mode = doc.createElement("span");
        const time = doc.createElement("strong");
        const action = doc.createElement("button");
        action.className = "primary-button";
        action.onclick = () => { toggleTimer(); render(); };
        doc.body.append(mode, time, action);
        function render() {
            const state = readTimer();
            mode.textContent = `Pomoya · ${state.mode}`;
            time.textContent = state.time;
            action.textContent = state.action;
        }
        render();
        const interval = win.setInterval(render, 250);
        close = () => win.close();
        dispose = () => win.clearInterval(interval);
        win.addEventListener("pagehide", reset, { once: true });
    }

    async function openVideo() {
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 270;
        const ctx = canvas.getContext("2d");
        function draw() {
            const state = readTimer();
            ctx.fillStyle = "#344b52";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#fff";
            ctx.textAlign = "center";
            ctx.font = "26px sans-serif";
            ctx.fillText(`Pomoya · ${state.mode}`, 240, 78);
            ctx.font = "80px monospace";
            ctx.fillText(state.time, 240, 178);
        }
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        const stream = canvas.captureStream(4);
        video.srcObject = stream;
        const interval = setInterval(draw, 250);
        dispose = () => {
            clearInterval(interval);
            stream.getTracks().forEach(track => track.stop());
            video.pause();
            video.srcObject = null;
        };
        draw();
        await video.play();
        await video.requestPictureInPicture();
        close = () => document.exitPictureInPicture();
        video.addEventListener("leavepictureinpicture", reset, { once: true });
    }

    button.addEventListener("click", async () => {
        button.disabled = true;
        status.textContent = "";
        try {
            if (close) await close();
            else {
                if (docPip) await openDocument();
                else await openVideo();
                button.textContent = "PiPを閉じる";
            }
        } catch (error) {
            reset();
            console.warn("Timer PiP unavailable:", error);
            status.textContent = "PiPを開閉できませんでした。ブラウザーの許可設定を確認してください。";
        } finally {
            button.disabled = false;
        }
    });
}
