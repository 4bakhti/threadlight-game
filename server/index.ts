import { GAME_NAME, SERVER_PORT } from "../shared/config.ts";
import { createGameServer } from "./app.ts";

// `npm run dev` passes the port, because PORT may be meant for the client there.
const port = Number(process.argv[2] ?? process.env.PORT ?? SERVER_PORT);
await createGameServer().listen(port);
console.log(`${GAME_NAME} server is listening on port ${port}`);
