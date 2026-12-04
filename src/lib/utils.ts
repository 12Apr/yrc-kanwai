import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const baht = (n: number) =>
  (n < 0 ? "−" : "") + Math.abs(Math.round(n)).toLocaleString("th-TH") + " บาท";

export const num = (n: number) => Math.round(n).toLocaleString("th-TH");

export const thDate = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString("th-TH", { day: "numeric", month: "short" });
};
