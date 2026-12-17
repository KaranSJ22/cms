import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { getNowIST, getYesterdayIST } from "../utils/dateTime.js";
import { runEndOfDayNoShowSweep } from "../modules/booking/booking.service.js";

const SWEEP_POLL_INTERVAL_MS = 5 * 60 * 1000;
const STARTUP_CATCHUP_DELAY_MS = 10 * 1000;

let startupTimer = null;
let pollTimer = null;
let inFlightSweep = false;
let lastSweptCutoffDate = null;

/**
 * Parses an `"HH:MM"` 24-hour IST clock string into `{ hour, minute }`.
 * Falls back to `00:15` if missing or malformed.
 *
 * @param {string} [timeStr] - Time string formatted as `HH:MM`
 * @returns {{ hour: number, minute: number }} Normalized hour and minute
 */
export const parseSweepTimeIST = (timeStr = env.NOSHOW_SWEEP_TIME_IST) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || "").trim());
  if (!match) {
    return { hour: 0, minute: 15 };
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { hour: 0, minute: 15 };
  }
  return { hour, minute };
};

/**
 * Determines whether an end-of-day no-show sweep is due at the given IST moment
 * and which service date (`YYYY-MM-DD`) should be closed out.
 *
 * - Post-midnight schedules (`hour < 12`, e.g. `00:15`): target cutoff is yesterday IST.
 * - Late-night schedules (`hour >= 12`, e.g. `23:55`): target cutoff is today IST once reached.
 *
 * @param {object} [params={}] - Schedule evaluation context
 * @param {import("dayjs").Dayjs} [params.nowIst] - Current IST dayjs instance
 * @param {string} [params.scheduleTimeStr] - Configured `HH:MM` IST run time
 * @param {string|null} [params.lastSweptDate] - Last cutoff date already swept in this process
 * @returns {{ due: boolean, cutoffDate: string }} Evaluation result
 */
export const evaluateNoShowSchedule = ({
  nowIst = getNowIST(),
  scheduleTimeStr = env.NOSHOW_SWEEP_TIME_IST,
  lastSweptDate = lastSweptCutoffDate,
} = {}) => {
  const { hour, minute } = parseSweepTimeIST(scheduleTimeStr);
  const currentMinutes = nowIst.hour() * 60 + nowIst.minute();
  const scheduledMinutes = hour * 60 + minute;

  const cutoffDate =
    hour < 12
      ? nowIst.subtract(1, "day").format("YYYY-MM-DD")
      : nowIst.format("YYYY-MM-DD");

  const due = currentMinutes >= scheduledMinutes && lastSweptDate !== cutoffDate;
  return { due, cutoffDate };
};

/**
 * Executes a single guarded no-show batch sweep, preventing overlapping runs.
 *
 * @param {object} [options={}] - Execution options
 * @param {string} [options.cutoffDate] - Target cutoff date (`YYYY-MM-DD` in IST)
 * @param {string} [options.trigger="scheduled"] - Log tag (`"startup"`, `"scheduled"`, `"manual"`)
 * @returns {Promise<{ CUTOFF_DATE: string, PROCESSED_COUNT: number }|null>} Result or `null` if skipped/failed
 */
export const executeNoShowSweep = async ({
  cutoffDate = getYesterdayIST(),
  trigger = "scheduled",
} = {}) => {
  if (inFlightSweep) {
    logger.debug({ trigger, cutoffDate }, "Skipping no-show sweep: previous run still in progress");
    return null;
  }

  inFlightSweep = true;
  try {
    const result = await runEndOfDayNoShowSweep({ cutoffDate });
    lastSweptCutoffDate = result.CUTOFF_DATE;
    logger.info(
      { trigger, cutoffDate: result.CUTOFF_DATE, processedCount: result.PROCESSED_COUNT },
      "End-of-day no-show sweep completed"
    );
    return result;
  } catch (err) {
    logger.error({ err, trigger, cutoffDate }, "End-of-day no-show sweep failed");
    return null;
  } finally {
    inFlightSweep = false;
  }
};

/**
 * Starts the daily IST end-of-day no-show sweep scheduler and a startup catch-up check.
 * Skipped automatically in test environments or when `NOSHOW_SWEEP_ENABLED=false`.
 */
export const startNoShowSweepJob = () => {
  if (!env.NOSHOW_SWEEP_ENABLED || env.NODE_ENV === "test" || process.env.VITEST) {
    return;
  }
  if (pollTimer || startupTimer) {
    return;
  }

  const { hour, minute } = parseSweepTimeIST(env.NOSHOW_SWEEP_TIME_IST);
  logger.info(
    {
      scheduleIst: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      userId: env.NOSHOW_SWEEP_USER_ID,
    },
    "Initialized end-of-day no-show sweep scheduler"
  );

  startupTimer = setTimeout(() => {
    startupTimer = null;
    executeNoShowSweep({ cutoffDate: getYesterdayIST(), trigger: "startup-catchup" });
  }, STARTUP_CATCHUP_DELAY_MS);
  if (typeof startupTimer.unref === "function") {
    startupTimer.unref();
  }

  pollTimer = setInterval(() => {
    const { due, cutoffDate } = evaluateNoShowSchedule();
    if (due) {
      executeNoShowSweep({ cutoffDate, trigger: "scheduled" });
    }
  }, SWEEP_POLL_INTERVAL_MS);
  if (typeof pollTimer.unref === "function") {
    pollTimer.unref();
  }
};

/**
 * Stops the background no-show sweep timers during graceful shutdown.
 */
export const stopNoShowSweepJob = () => {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};

/**
 * Resets internal scheduler state (intended for unit tests).
 */
export const resetNoShowSweepState = () => {
  stopNoShowSweepJob();
  inFlightSweep = false;
  lastSweptCutoffDate = null;
};
