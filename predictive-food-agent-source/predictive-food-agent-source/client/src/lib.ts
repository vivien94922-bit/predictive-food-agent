import { useEffect, useState } from "react";
import type { ApiResponse } from "./api";
import { api } from "./api";

import beefNoodle from "./assets/beef-noodle.jpg";
import salmonSushi from "./assets/salmon-sushi.jpg";
import mala from "./assets/mala.jpg";
import chickenSalad from "./assets/chicken-salad.jpg";
import burger from "./assets/burger.jpg";
import pasta from "./assets/pasta.jpg";
import braisedPorkRice from "./assets/braised-pork-rice.jpg";
import bibimbap from "./assets/bibimbap.jpg";
import pho from "./assets/pho.jpg";
import eggPancake from "./assets/egg-pancake.jpg";
import danbing from "./assets/danbing.jpg";
import toastSandwich from "./assets/toast-sandwich.jpg";
import riceBall from "./assets/rice-ball.jpg";
import congee from "./assets/congee.jpg";
import ramen from "./assets/ramen.jpg";
import padKrapao from "./assets/pad-krapao.jpg";

export const DISH_IMAGES: Record<string, string> = {
  "beef-noodle": beefNoodle,
  "salmon-sushi": salmonSushi,
  mala,
  "chicken-salad": chickenSalad,
  burger,
  pasta,
  "braised-pork-rice": braisedPorkRice,
  bibimbap,
  pho,
  "egg-pancake": eggPancake,
  danbing,
  "toast-sandwich": toastSandwich,
  "rice-ball": riceBall,
  congee,
  ramen,
  "pad-krapao": padKrapao,
};

export type Bootstrap = ApiResponse<typeof api, "getBootstrap">;
export type Dish = Bootstrap["wishlist"]["items"][number]["dish"];
export type Preferences = Bootstrap["preferences"];
export type NotifySettings = Bootstrap["notifySettings"];
export type LearnedPreference = Bootstrap["learnedPreferences"][number];
export type Order = Bootstrap["orders"][number];
export type Wishlist = Bootstrap["wishlist"];
export type Prediction = ApiResponse<typeof api, "getPrediction">;
export type WeatherResult = ApiResponse<typeof api, "getWeather">;
export type Analytics = ApiResponse<typeof api, "getAnalytics">;
export type ProactivePrompt = ApiResponse<typeof api, "getProactivePrompt">;
export type Shop = Prediction["shops"][number];
export type ShopData = Prediction["shopData"];

/**
 * Pressing「確定」only creates an order request — it is NOT ordered yet
 * and NOT charged. Every order surface repeats this so the user never
 * mistakes the button for a placed order: execution waits for Muse's
 * browser on the platform and needs the platform login, the delivery
 * location confirmed from that order's locate （門牌/樓層）, and total +
 * payment authorization. No fixed delivery address: every open and
 * every order re-locates.
 */
export const ORDER_NOT_PLACED_NOTE =
  "還沒真的下單、未扣款；待 Muse 用瀏覽器在平台執行，需平台登入、依當次定位確認外送位置（門牌/樓層）、確認總價與付款授權，卡住會明說卡在哪一步。";

export function formatKm(km: number | null): string {
  if (km == null) return "距離未知";
  return km < 1 ? `${Math.round(km * 1000)} 公尺` : `${km.toFixed(1)} 公里`;
}

export interface TotalEstimate {
  /** Per-unit price range after size/portion adjustment (equal when the
   *  user entered the real platform price). */
  unitMin: number;
  unitMax: number;
  subtotalMin: number;
  subtotalMax: number;
  deliveryFee: number | null;
  packagingFee: number | null;
  serviceFeeMin: number | null;
  serviceFeeMax: number | null;
  totalMin: number;
  totalMax: number;
  /** true when total is a single figure (user-entered price). */
  exact: boolean;
  minOrderAmount: number | null;
  /** met = subtotal certainly reaches the minimum; maybe = depends on
   *  the real item price; short = certainly below, shortBy = gap range. */
  minOrderStatus: "met" | "maybe" | "short" | "unknown";
  shortByMin: number;
  shortByMax: number;
}

/**
 * Automatic total-price estimate incl. delivery fee. Item price is a
 * labelled typical-price range from the server (real menu prices cannot
 * be fetched — foodpanda menu pages are bot-protected) unless the user
 * enters the real platform price, which recalculates exactly.
 * Customization assumptions: sweetness/ice/spicy add nothing; 大杯
 * +NT$10–20, 大份 +NT$30–60, 小份 −NT$10–20. Delivery fee is the
 * platform-returned minimum ("起"); service/packaging fees count only
 * when the platform returned them; discounts are never deducted.
 */
export function estimateTotal(
  shop: Shop,
  opts: {
    qty: number;
    isDrink: boolean;
    size: string;
    portion: string;
    userUnitPrice: number | null;
  },
): TotalEstimate | null {
  // Fallback for shop snapshots stored before price estimates existed
  // (old chat messages): same labelled typical-range assumption.
  const est =
    shop.priceEstimate ??
    (opts.userUnitPrice == null
      ? {
          itemName: shop.intent?.item ?? shop.matchedDish?.name ?? "餐點",
          unitMin: opts.isDrink ? 30 : 120,
          unitMax: opts.isDrink ? 95 : 280,
          basis: "",
        }
      : null);
  if (!est && opts.userUnitPrice == null) return null;
  let unitMin: number;
  let unitMax: number;
  if (opts.userUnitPrice != null) {
    unitMin = opts.userUnitPrice;
    unitMax = opts.userUnitPrice;
  } else if (est) {
    unitMin = est.unitMin;
    unitMax = est.unitMax;
    if (opts.isDrink && opts.size === "大杯") {
      unitMin += 10;
      unitMax += 20;
    }
    if (!opts.isDrink && opts.portion === "大份") {
      unitMin += 30;
      unitMax += 60;
    }
    if (!opts.isDrink && opts.portion === "小份") {
      unitMin = Math.max(10, unitMin - 20);
      unitMax = Math.max(unitMin, unitMax - 10);
    }
  } else {
    return null;
  }
  const subtotalMin = unitMin * opts.qty;
  const subtotalMax = unitMax * opts.qty;
  const serviceFeeMin =
    shop.serviceFeePercent != null
      ? Math.round(subtotalMin * (shop.serviceFeePercent / 100))
      : null;
  const serviceFeeMax =
    shop.serviceFeePercent != null
      ? Math.round(subtotalMax * (shop.serviceFeePercent / 100))
      : null;
  const fees = (shop.deliveryFee ?? 0) + (shop.packagingFee ?? 0);
  const totalMin = subtotalMin + fees + (serviceFeeMin ?? 0);
  const totalMax = subtotalMax + fees + (serviceFeeMax ?? 0);
  const minOrderAmount = shop.minOrderAmount;
  let minOrderStatus: TotalEstimate["minOrderStatus"] = "unknown";
  let shortByMin = 0;
  let shortByMax = 0;
  if (minOrderAmount != null) {
    if (subtotalMin >= minOrderAmount) {
      minOrderStatus = "met";
    } else if (subtotalMax >= minOrderAmount) {
      minOrderStatus = "maybe";
      shortByMax = Math.round(minOrderAmount - subtotalMin);
    } else {
      minOrderStatus = "short";
      shortByMin = Math.round(minOrderAmount - subtotalMax);
      shortByMax = Math.round(minOrderAmount - subtotalMin);
    }
  }
  return {
    unitMin,
    unitMax,
    subtotalMin,
    subtotalMax,
    deliveryFee: shop.deliveryFee,
    packagingFee: shop.packagingFee,
    serviceFeeMin,
    serviceFeeMax,
    totalMin: Math.round(totalMin),
    totalMax: Math.round(totalMax),
    exact: opts.userUnitPrice != null,
    minOrderAmount,
    minOrderStatus,
    shortByMin,
    shortByMax,
  };
}

export function formatTotalRange(e: TotalEstimate): string {
  return e.totalMin === e.totalMax
    ? `NT$${e.totalMin}`
    : `NT$${e.totalMin}–${e.totalMax}`;
}

export function formatFetchedAt(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false })
    : d.toLocaleString("zh-TW", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
}

// Conversation-first: chat is the main screen; there is no home page.
export type View =
  | "chat"
  | "recommend"
  | "analytics"
  | "orders"
  | "preferences"
  | "notify"
  | "spec";

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function formatClock(d: Date, timeZone?: string | null): string {
  try {
    return d.toLocaleTimeString("zh-TW", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return d.toLocaleTimeString("zh-TW", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
}

export function formatDate(d: Date, timeZone?: string | null): string {
  try {
    return d.toLocaleDateString("zh-TW", {
      month: "long",
      day: "numeric",
      weekday: "long",
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return d.toLocaleDateString("zh-TW", {
      month: "long",
      day: "numeric",
      weekday: "long",
    });
  }
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("zh-TW", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export const STATUS_LABELS: Record<Order["status"], string> = {
  confirmed: "待執行",
  to_platform: "執行中",
  submitted: "已在平台送出",
  preparing: "製作中",
  delivering: "外送中",
  delivered: "已送達",
  completed: "已完成",
  cancelled: "已取消",
};

/** Tracking flow shown on each order (cancelled/completed are terminal). */
export const ORDER_STATUS_FLOW: Array<Order["status"]> = [
  "confirmed",
  "to_platform",
  "submitted",
  "preparing",
  "delivering",
  "delivered",
];

export const PERIOD_ORDER = ["breakfast", "lunch", "dinner", "lateNight"] as const;
export const PERIOD_LABELS: Record<string, string> = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐",
  lateNight: "宵夜",
};
