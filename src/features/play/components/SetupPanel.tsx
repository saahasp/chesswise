import { useId } from "react";
import { BOT_LEVELS } from "@/engine";
import { Button, Segmented } from "@/components/ui";
import { usePersistentState } from "@/lib/usePersistentState";
import { TIME_CONTROLS, type ColorChoice, type GameSetup, type TimeControlId } from "../game/types";

const DEFAULT_SETUP: GameSetup = { botLevel: 2, color: "w", coachMode: true, timeControl: "none" };

const COLOR_OPTIONS: { value: ColorChoice; label: string }[] = [
  { value: "w", label: "White" },
  { value: "random", label: "Random" },
  { value: "b", label: "Black" },
];

const TC_OPTIONS: { value: TimeControlId; label: string }[] = [
  { value: "none", label: "Untimed" },
  ...(["10+0", "5+3", "3+2"] as const).map((id) => ({ value: id, label: TIME_CONTROLS[id]!.label })),
];

export function SetupPanel({
  onStart,
  hasSavedGame,
  onResume,
}: {
  onStart: (setup: GameSetup) => void;
  hasSavedGame?: boolean;
  onResume?: () => void;
}) {
  const [setup, setSetup] = usePersistentState<GameSetup>("play:setup", DEFAULT_SETUP);
  const coachId = useId();
  const levels = BOT_LEVELS;
  const selected = levels.find((l) => l.id === setup.botLevel) ?? levels[0];
  const update = (patch: Partial<GameSetup>) => setSetup((s) => ({ ...s, ...patch }));

  return (
    <section className="play-setup" aria-labelledby="play-setup-title">
      <header className="play-setup__head">
        <p className="play-eyebrow">Play vs Coach-bot</p>
        <h1 id="play-setup-title">Pick your sparring partner</h1>
        <p className="play-setup__lede">
          Every bot is a study buddy with a different level. Turn on the coach and you'll get hints when you're
          stuck and friendly feedback after every move.
        </p>
      </header>

      <fieldset className="play-setup__group">
        <legend>Opponent</legend>
        {levels.length === 0 ? (
          <p className="play-muted">Loading the bots…</p>
        ) : (
          <div className="play-bots" role="radiogroup" aria-label="Choose a bot">
            {levels.map((l) => {
              const active = l.id === selected?.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className="play-bot"
                  onClick={() => update({ botLevel: l.id })}
                >
                  <span className="play-bot__avatar" aria-hidden="true">
                    {l.name.slice(0, 1)}
                  </span>
                  <span className="play-bot__body">
                    <span className="play-bot__name">{l.name}</span>
                    <span className="play-bot__elo">~{l.elo}</span>
                    <span className="play-bot__blurb">{l.blurb}</span>
                  </span>
                  <span className="play-bot__level" aria-label={`Level ${l.id} of ${levels.length}`}>
                    {Array.from({ length: levels.length }, (_, i) => (
                      <i key={i} data-on={i < l.id || undefined} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      <div className="play-setup__row">
        <fieldset className="play-setup__group">
          <legend>Play as</legend>
          <Segmented ariaLabel="Your colour" value={setup.color} options={COLOR_OPTIONS} onChange={(color) => update({ color })} />
        </fieldset>
        <fieldset className="play-setup__group">
          <legend>Time control</legend>
          <Segmented
            ariaLabel="Time control"
            value={setup.timeControl}
            options={TC_OPTIONS}
            onChange={(timeControl) => update({ timeControl })}
          />
        </fieldset>
      </div>

      <label className="play-switch" htmlFor={coachId}>
        <input
          id={coachId}
          type="checkbox"
          role="switch"
          checked={setup.coachMode}
          onChange={(e) => update({ coachMode: e.target.checked })}
        />
        <span className="play-switch__track" aria-hidden="true" />
        <span>
          <strong>Coach mode</strong>
          <span className="play-muted"> — hints on demand and feedback after each move</span>
        </span>
      </label>

      <div className="play-setup__actions">
        <Button variant="primary" size="lg" disabled={!selected} onClick={() => selected && onStart({ ...setup, botLevel: selected.id })}>
          {selected ? `Play ${selected.name}` : "Start game"}
        </Button>
        {hasSavedGame && onResume && (
          <Button variant="ghost" onClick={onResume}>
            Back to current game
          </Button>
        )}
      </div>
    </section>
  );
}
