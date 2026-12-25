import { GAME_NAME, SERVER_PORT } from "../shared/config.ts";
import { createGameServer } from "./app.ts";

const port = Number(process.env.PORT ?? SERVER_PORT);
await createGameServer().listen(port);
console.log(`${GAME_NAME} server is listening on port ${port}`);
