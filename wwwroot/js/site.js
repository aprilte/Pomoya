import { setupPip } from "./timer-pip.js";
import { setupHarborScenes } from "./harbor-scenes.js";

(() => {
    setupHarborScenes();
    const timerDisplay = document.querySelector("#timer");
    const startButton = document.querySelector("#start-button");
    const resetButton = document.querySelector("#reset-button");
    const modeLabel = document.querySelector("#mode-label");
    const sessionCount = document.querySelector("#session-count strong");
    const feelingMessage = document.querySelector("#feeling-message");
    const modeButtons = [...document.querySelectorAll(".mode-button")];
    const feelingButtons = [...document.querySelectorAll(".feeling-button")];
    const durations = { focus: 25 * 60, break: 5 * 60 };
    const messages = {
        穏やか: "穏やかな気持ちで、ひとつずつ。",
        やる気: "その気持ちを大切に。いいスタートです。",
        おつかれ: "短い時間でも大丈夫。できる分だけ。"
    };

    let mode = "focus";
    let remaining = durations[mode];
    let deadline = 0;
    let intervalId = null;
    let completedSessions = 0;

    function renderTime() {
        const minutes = Math.floor(remaining / 60).toString().padStart(2, "0");
        const seconds = (remaining % 60).toString().padStart(2, "0");
        timerDisplay.textContent = `${minutes}:${seconds}`;
    }

    function stopTimer() {
        window.clearInterval(intervalId);
        intervalId = null;
        deadline = 0;
    }

    function setMode(nextMode) {
        if (mode === nextMode) return;
        stopTimer();
        mode = nextMode;
        remaining = durations[mode];
        modeButtons.forEach((button) => {
            const selected = button.dataset.mode === mode;
            button.classList.toggle("is-active", selected);
            button.setAttribute("aria-pressed", selected.toString());
        });
        modeLabel.textContent = mode === "focus" ? "自分のペースで大丈夫" : "ゆっくり深呼吸しよう";
        startButton.textContent = "はじめる";
        renderTime();
    }

    function tick() {
        remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        renderTime();

        if (remaining === 0) {
            stopTimer();
            if (mode === "focus") {
                completedSessions += 1;
                sessionCount.textContent = completedSessions.toString();
                setMode("break");
            } else {
                setMode("focus");
            }
            modeLabel.textContent = "おつかれさま。切り替えていきましょう";
            startButton.textContent = "はじめる";
        }
    }

    startButton.addEventListener("click", () => {
        if (intervalId !== null) {
            tick();
            if (intervalId === null) return;
            stopTimer();
            startButton.textContent = "つづける";
            renderTime();
            return;
        }

        deadline = Date.now() + remaining * 1000;
        startButton.textContent = "一時停止";
        intervalId = window.setInterval(tick, 250);
        tick();
    });

    resetButton.addEventListener("click", () => {
        stopTimer();
        remaining = durations[mode];
        startButton.textContent = "はじめる";
        modeLabel.textContent = mode === "focus" ? "自分のペースで大丈夫" : "ゆっくり深呼吸しよう";
        renderTime();
    });

    modeButtons.forEach((button) => {
        button.addEventListener("click", () => setMode(button.dataset.mode));
    });

    feelingButtons.forEach((button) => {
        button.addEventListener("click", () => {
            feelingButtons.forEach((option) => {
                const selected = option === button;
                option.classList.toggle("is-selected", selected);
                option.setAttribute("aria-pressed", selected.toString());
            });
            feelingMessage.textContent = messages[button.dataset.feeling];
        });
    });

    renderTime();
    function refresh() {
        if (intervalId !== null) tick();
    }
    document.addEventListener("visibilitychange", refresh);
    setupPip(() => {
        refresh();
        return {
            time: timerDisplay.textContent,
            mode: mode === "focus" ? "集中" : "ひと休み",
            action: startButton.textContent
        };
    }, () => startButton.click());
})();
