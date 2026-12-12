"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ALERTS_KEY,
  MAX_ALERTS,
  checkAlerts,
  parseAlerts,
  parseTarget,
  pendingByCurrency,
  type AlertDir,
  type PriceAlert,
} from "@/lib/alerts";
import { money } from "./format";

const CHECK_EVERY_MS = 60_000;
const CREDIT = "Data by Coingecko API";

type Prices = Record<string, Record<string, number | null>>;
type CurrencyLike = { code: string; unit: string };

function canNotify() {
  return typeof window !== "undefined" && "Notification" in window;
}

async function showNotification(title: string, body: string) {
  if (!canNotify() || Notification.permission !== "granted") return;
  const opts = { body, icon: "/icon.svg", tag: title };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return void (await reg.showNotification(title, opts));
  } catch {}
  try {
    new Notification(title, opts);
  } catch {}
}

function registerWorker() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
}

export function alertTitle(a: PriceAlert, unit: string) {
  return `${a.symbol} is ${a.dir} ${money(a.target, a.currency, unit, { small: true })}`;
}

export function useAlerts(units: Record<string, string>) {
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [prices, setPrices] = useState<Prices>({});
  const [justFired, setJustFired] = useState<PriceAlert[]>([]);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const alertsRef = useRef(alerts);
  const unitsRef = useRef(units);
  unitsRef.current = units;

  const save = useCallback((next: PriceAlert[]) => {
    alertsRef.current = next;
    setAlerts(next);
    try {
      localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  useEffect(() => {
    const saved = parseAlerts(localStorage.getItem(ALERTS_KEY));
    alertsRef.current = saved;
    setAlerts(saved);
    setPermission(canNotify() ? Notification.permission : "unsupported");
    if (saved.some((a) => !a.firedAt)) registerWorker();
  }, []);

  const check = useCallback(async () => {
    const groups = pendingByCurrency(alertsRef.current);
    if (!groups.size) return;
    const got: Prices = {};
    await Promise.all(
      [...groups].map(async ([cur, mints]) => {
        try {
          const r = await fetch(`/api/prices?currency=${cur}&mints=${mints.join(",")}`);
          if (r.ok) got[cur] = (await r.json()).prices ?? {};
        } catch {}
      }),
    );
    setPrices((p) => ({ ...p, ...got }));
    const { alerts: next, fired } = checkAlerts(alertsRef.current, got, Date.now());
    if (!fired.length) return;
    save(next);
    setJustFired((f) => [...fired, ...f].slice(0, 5));
    for (const a of fired) {
      const unit = unitsRef.current[a.currency] ?? a.currency.toUpperCase();
      const now = got[a.currency]?.[a.mint];
      await showNotification(
        alertTitle(a, unit),
        `It's now ${money(now, a.currency, unit, { small: true })}. ${CREDIT}. Not financial advice.`,
      );
    }
  }, [save]);

  const pending = alerts.some((a) => !a.firedAt);
  useEffect(() => {
    if (!pending) return;
    check();
    const id = setInterval(() => document.visibilityState === "visible" && check(), CHECK_EVERY_MS);
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [pending, check]);

  const add = useCallback(
    async (a: Omit<PriceAlert, "id" | "createdAt">): Promise<boolean> => {
      if (alertsRef.current.length >= MAX_ALERTS) return false;
      save([...alertsRef.current, { ...a, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now() }]);
      registerWorker();
      // Ask in the background so the form can close straight away.
      if (canNotify() && Notification.permission === "default") {
        Notification.requestPermission()
          .then(setPermission)
          .catch(() => {});
      }
      return true;
    },
    [save],
  );

  const remove = useCallback((id: string) => save(alertsRef.current.filter((a) => a.id !== id)), [save]);
  const dismiss = useCallback((id: string) => setJustFired((f) => f.filter((a) => a.id !== id)), []);

  return { alerts, prices, justFired, permission, add, remove, dismiss, full: alerts.length >= MAX_ALERTS };
}

export function AlertForm({
  symbol,
  mint,
  price,
  cur,
  cols = 1,
  full,
  onAdd,
  onClose,
  inline,
}: {
  symbol: string;
  mint: string;
  price: number | null;
  cur: CurrencyLike;
  cols?: number;
  inline?: boolean;
  full: boolean;
  onAdd: (a: Omit<PriceAlert, "id" | "createdAt">) => Promise<boolean>;
  onClose: () => void;
}) {
  const [dir, setDir] = useState<AlertDir>("above");
  const [text, setText] = useState(price ? String(Number(price.toPrecision(4))) : "");
  const [msg, setMsg] = useState("");
  const target = parseTarget(text);
  const body = (
    <>
        <form
          className="alert-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!target) return setMsg("Type a price, like 80000 or 0.002.");
            const ok = await onAdd({ mint, symbol, currency: cur.code, dir, target });
            if (!ok) return setMsg(`You can keep up to 20 alerts. Remove one first.`);
            onClose();
          }}
        >
          <span>
            Tell me when <strong>{symbol}</strong> goes
          </span>
          <select aria-label="Above or below" value={dir} onChange={(e) => setDir(e.target.value as AlertDir)}>
            <option value="above">above</option>
            <option value="below">below</option>
          </select>
          <label className="target">
            <span>{cur.code.toUpperCase()}</span>
            <input
              aria-label={`Price in ${cur.code.toUpperCase()}`}
              inputMode="decimal"
              autoComplete="off"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setMsg("");
              }}
            />
          </label>
          <button type="submit" disabled={full}>
            Set alert
          </button>
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
        </form>
        <p className="muted small">
          Now {money(price, cur.code, cur.unit, { small: true })} each. {msg || "Your browser will ask once if it may show notifications."}
        </p>
    </>
  );
  if (inline) return <div className="alert-row inline">{body}</div>;
  return (
    <tr className="alert-row">
      <td colSpan={cols}>{body}</td>
    </tr>
  );
}

export function AlertHits({
  hits,
  units,
  onDismiss,
}: {
  hits: PriceAlert[];
  units: Record<string, string>;
  onDismiss: (id: string) => void;
}) {
  if (!hits.length) return null;
  return (
    <div className="alert-hits" role="status">
      {hits.map((a) => (
        <p key={a.id} className="alert-hit">
          <span>🔔 {alertTitle(a, units[a.currency] ?? a.currency.toUpperCase())}.</span>
          <button className="link" onClick={() => onDismiss(a.id)}>
            OK
          </button>
        </p>
      ))}
    </div>
  );
}

export function AlertsCard({
  alerts,
  prices,
  permission,
  units,
  onRemove,
}: {
  alerts: PriceAlert[];
  prices: Prices;
  permission: NotificationPermission | "unsupported";
  units: Record<string, string>;
  onRemove: (id: string) => void;
}) {
  if (!alerts.length) return null;
  const unit = (c: string) => units[c] ?? c.toUpperCase();
  return (
    <div className="card alerts">
      <h2>
        Price alerts <span className="muted">({alerts.length})</span>
      </h2>
      <ul>
        {alerts.map((a) => {
          const now = prices[a.currency]?.[a.mint];
          return (
            <li key={a.id} className={a.firedAt ? "done" : ""}>
              <span>
                <strong>{a.symbol}</strong> {a.dir} {money(a.target, a.currency, unit(a.currency), { small: true })}
                <span className="muted small">
                  {" "}
                  · {a.firedAt ? "reached" : now != null ? `now ${money(now, a.currency, unit(a.currency), { small: true })}` : "waiting"}
                </span>
              </span>
              <button className="link" onClick={() => onRemove(a.id)} aria-label={`Remove ${a.symbol} alert`}>
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      <p className="muted small">
        Checked every minute while LocalWorth is open in a tab. Saved only in this browser, no account needed.
        {permission === "denied" && " Notifications are blocked for this site, so alerts show on this page only."}
        {permission === "unsupported" && " This browser can't show notifications, so alerts show on this page only."}
      </p>
      <p className="credit">{CREDIT}</p>
    </div>
  );
}
