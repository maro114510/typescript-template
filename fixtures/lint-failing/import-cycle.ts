import { pong } from "./import-cycle-pong.ts";

export const ping = (): number => pong();
export const serve = (): number => 1;
