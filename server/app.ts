import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import { ROOM } from "../shared/messages.ts";
import { MAX_MESSAGE } from "../shared/picture.ts";
import { CrewRoom } from "./room.ts";

const clientBuild = fileURLToPath(new URL("../dist", import.meta.url));

/** Builds the game server. In production it also serves the built client from `dist/`. */
export function createGameServer(): Server {
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ maxPayload: MAX_MESSAGE }),
    express: (app) => {
      // The host and the evaluator ask here whether the game is up.
      app.get("/health", (_request, response) => {
        response.set("Cache-Control", "no-store").json({ status: "ok" });
      });
      if (existsSync(clientBuild)) app.use(express.static(clientBuild));
    },
  });
  server.define(ROOM, CrewRoom);
  return server;
}
