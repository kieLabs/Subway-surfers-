"use client";

import { useCallback, useRef, useState } from "react";
import GameCanvas, {
  type GameCanvasHandle,
  type GameStats,
  type RunnerAvatar,
} from "./runner";
import { playNote, toggleMusic } from "./sound";

const avatars: { id: RunnerAvatar; name: string; tag: string; color: string }[] =
  [
    { id: "orbit", name: "ORBIT", tag: "The night pilot", color: "#b9f4dc" },
    { id: "nova", name: "NOVA", tag: "The spark chaser", color: "#ff9d72" },
    { id: "kite", name: "KITE", tag: "The sky drifter", color: "#c5a5ff" },
  ];

const powerLabels: Record<string, string> = {
  magnet: "Coin magnet",
  jetpack: "Sky glider",
  sneakers: "Moon boots",
  board: "Glow board",
};

export default function Home() {
  const game = useRef<GameCanvasHandle>(null);
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    coins: 0,
    speed: 1,
    powers: [],
  });
  const [playing, setPlaying] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [avatar, setAvatar] = useState<RunnerAvatar>("orbit");
  const [result, setResult] = useState<GameStats | null>(null);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [message, setMessage] = useState("");

  const startRun = useCallback(() => {
    toggleMusic(true);
    setMusicEnabled(true);
    setResult(null);
    setMessage("");
    setStats({ score: 0, coins: 0, speed: 1, powers: [] });
    setHasRun(true);
    setPlaying(true);
    game.current?.start(avatar);
  }, [avatar]);

  const handleGameOver = useCallback((finalStats: GameStats) => {
    setPlaying(false);
    setResult(finalStats);
  }, []);

  const handleMessage = useCallback((text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 1700);
  }, []);

  function handleSound() {
    const enabled = !musicEnabled;
    setMusicEnabled(enabled);
    toggleMusic(enabled);
    if (enabled) playNote("coin");
  }

  const controls = [
    { symbol: "←", label: "LEFT", run: () => game.current?.act("left") },
    { symbol: "↑", label: "JUMP", run: () => game.current?.act("jump") },
    { symbol: "↓", label: "SLIDE", run: () => game.current?.act("slide") },
    { symbol: "→", label: "RIGHT", run: () => game.current?.act("right") },
  ];

  return (
    <main className="game-shell">
      <GameCanvas
        ref={game}
        running={playing}
        onStats={setStats}
        onGameOver={handleGameOver}
        onMessage={handleMessage}
      />

      <div className="vignette" aria-hidden="true" />
      <header className="topbar">
        <a className="brand" href="#" aria-label="Neon Rail Rush home">
          <span className="brand-mark">NR</span>
          <span className="brand-name">
            NEON <b>RAIL</b>
          </span>
        </a>
        <div className="top-actions">
          <div className="run-chip">
            <span className={`live-dot ${playing ? "is-live" : ""}`} />
            {playing ? "NIGHT RUN" : "MIDNIGHT CITY"}
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={handleSound}
            aria-label={musicEnabled ? "Mute music" : "Enable music"}
            title={musicEnabled ? "Mute music" : "Enable music"}
          >
            {musicEnabled ? "♫" : "♪"}
          </button>
        </div>
      </header>

      <section className="hud" aria-label="Run stats">
        <div className="stat-card score-card">
          <span className="stat-label">DISTANCE</span>
          <strong>{String(Math.floor(stats.score)).padStart(6, "0")}</strong>
          <span className="stat-unit">METERS</span>
        </div>
        <div className="stat-card coin-card">
          <span className="coin-symbol">✦</span>
          <div>
            <span className="stat-label">STARDUST</span>
            <strong>{String(stats.coins).padStart(2, "0")}</strong>
          </div>
        </div>
        {playing && (
          <div className="speed-card">
            <span className="speed-bars"><i /><i /><i /></span>
            <span>{stats.speed.toFixed(1)}×</span>
          </div>
        )}
      </section>

      <section className="power-stack" aria-live="polite">
        {stats.powers.map((power) => (
          <div className="power-pill" key={power.name}>
            <span>{power.icon}</span>
            <div className="power-copy">
              <b>{powerLabels[power.name] ?? power.name}</b>
              <span className="power-meter">
                <i style={{ width: `${power.fraction * 100}%` }} />
              </span>
            </div>
            <small>{Math.ceil(power.seconds)}s</small>
          </div>
        ))}
      </section>

      {message && <div className="toast">{message}</div>}

      {playing && (
        <div className="board-action">
          <button type="button" onClick={() => game.current?.act("board")}>
            <span>▰</span>
            <b>BOARD</b>
            <small>SPACE</small>
          </button>
        </div>
      )}

      {playing && (
        <section className="touch-controls" aria-label="Touch controls">
          {controls.map((control) => (
            <button
              type="button"
              key={control.label}
              onPointerDown={(event) => {
                event.preventDefault();
                control.run();
              }}
              aria-label={control.label}
            >
              <span>{control.symbol}</span>
              <small>{control.label}</small>
            </button>
          ))}
        </section>
      )}

      {!playing && (
        <div className="menu-layer">
          <section className="menu-card">
            <div className="eyebrow"><span /> AN ORIGINAL 3D ENDLESS RUNNER</div>
            <h1>
              OWN THE
              <br />
              <span>NIGHT SHIFT.</span>
            </h1>
            <p className="intro">
              One city. Three tracks. How far can you make it before sunrise?
            </p>

            {result ? (
              <div className="result-panel">
                <div>
                  <span>DISTANCE</span>
                  <b>{Math.floor(result.score)} <small>m</small></b>
                </div>
                <div>
                  <span>STARDUST</span>
                  <b>✦ {result.coins}</b>
                </div>
                <p>The night is still young. Run it back?</p>
              </div>
            ) : (
              <>
                <div className="avatar-heading">
                  <span>PICK YOUR RUNNER</span>
                  <span>01 — 03</span>
                </div>
                <div className="avatar-list">
                  {avatars.map((option, index) => (
                    <button
                      type="button"
                      key={option.id}
                      className={`avatar-option ${avatar === option.id ? "selected" : ""}`}
                      onClick={() => setAvatar(option.id)}
                      aria-pressed={avatar === option.id}
                    >
                      <span className={`avatar-badge avatar-${option.id}`}>
                        <i />
                      </span>
                      <span className="avatar-copy">
                        <b>{option.name}</b>
                        <small>{option.tag}</small>
                      </span>
                      <span className="avatar-number">0{index + 1}</span>
                      {avatar === option.id && <span className="selected-mark">✓</span>}
                    </button>
                  ))}
                </div>
              </>
            )}

            <button className="play-button" type="button" onClick={startRun}>
              <span>{result ? "RUN IT BACK" : hasRun ? "KEEP RUNNING" : "START YOUR RUN"}</span>
              <b>↗</b>
            </button>

            <div className="controls-note">
              <span><kbd>←</kbd><kbd>→</kbd> SWITCH LANES</span>
              <span><kbd>↑</kbd> JUMP <kbd>↓</kbd> SLIDE</span>
              <span><kbd>SPACE</kbd> BOARD</span>
            </div>
          </section>
          <div className="world-caption">
            <span>01:47 AM</span>
            <i />
            <span>THE AFTERHOURS DISTRICT</span>
          </div>
        </div>
      )}

      <footer className="bottom-hint">
        <span className="hint-orbit">✳</span>
        <span>COLLECT <b>STARDUST</b> · DODGE THE <b>DRONES</b> · CHASE THE DAWN</span>
      </footer>
    </main>
  );
}
