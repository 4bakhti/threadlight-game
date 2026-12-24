import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";

const clientBuild = fileURLToPath(new URL("../dist", import.meta.url));

/** Builds the game server. In production it also serves the built client from `dist/`. */
export function createGameServer(): Server {
  return new Server({
    greet: false,
    transport: new WebSocketTransport(),
    express: (app) => {
      if (existsSync(clientBuild)) app.use(express.static(clientBuild));
    },
  });
}
