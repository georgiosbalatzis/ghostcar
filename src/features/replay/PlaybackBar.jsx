import Icon from "../../components/ui/Icon.jsx";
import { formatLapTime } from "../../domain/laps.js";

function formatSpeed(speed) {
  return `${speed}×`;
}

// The scrubber runs in seconds through the slowest lap. Each driver follows their own timestamps.
// Play on a finished lap restarts it. The R shortcut also restarts.
export default function PlaybackBar({
  play,
  loop,
  progress,
  duration = 0,
  ticks = [],
  speed,
  speeds,
  onToggle,
  onLoop,
  onSeek,
  onSpeed,
  compact = false,
}) {
  return (
    <div className={`transport ${compact ? "transport--compact" : ""}`} role="group" aria-label="Αναπαραγωγή">
      <button
        type="button"
        className="transport__play"
        aria-label={play ? "Παύση" : "Αναπαραγωγή"}
        title={play ? "Παύση (Space)" : "Αναπαραγωγή (Space)"}
        onClick={onToggle}
      >
        <Icon name={play ? "pause" : "play"} size={20} />
      </button>
      <div className="transport__track">
        <input
          type="range"
          className="timeline"
          aria-label="Πρόοδος γύρου"
          aria-valuetext={`${(progress * duration).toFixed(1)} από ${duration.toFixed(1)} δευτερόλεπτα`}
          min="0"
          max="1"
          step="0.001"
          value={progress}
          style={{ "--p": progress }}
          onChange={(event) => onSeek(parseFloat(event.target.value))}
        />
        {/* Sector lines of the fastest lap (official sector times) on the time axis. */}
        {ticks.length > 0 &&
          [0, ...ticks].map((tick, index) => (
            <span key={index} className="transport__sector" style={{ left: `${tick * 100}%` }} aria-hidden="true">
              S{index + 1}
            </span>
          ))}
      </div>
      <span className="transport__time num">
        <b>{formatLapTime(progress * duration)}</b>
        <span> / {formatLapTime(duration)}</span>
      </span>
      {!compact && (
        <div className="transport__secondary">
          <button
            type="button"
            className="btn btn--line transport__loop"
            aria-pressed={loop}
            title="Επανάληψη (L)"
            onClick={onLoop}
          >
            <Icon name="loop" size={18} />
            <span className="transport__loop-label">Επανάληψη</span>
          </button>
          <select
            className="select transport__speed"
            aria-label="Ταχύτητα αναπαραγωγής"
            value={speed}
            onChange={(event) => onSpeed(parseFloat(event.target.value))}
          >
            {speeds.map((value) => (
              <option key={value} value={value}>
                {formatSpeed(value)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
