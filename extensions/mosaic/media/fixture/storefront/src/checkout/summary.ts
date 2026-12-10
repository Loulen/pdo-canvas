import { total, type Line } from "../cart/total";

export function summary(lines: Line[]): string {
  return `${lines.length} item(s), ${total(lines).toFixed(2)}`;
}
