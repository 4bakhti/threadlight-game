import { GAME_NAME } from "../shared/config.ts";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("Missing #app element");
app.textContent = GAME_NAME;
