// Hoon: /- and /+ imports become arrows into the desk's sur/ and lib/, :: comments become summaries.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const build = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", "atlas", "build.mjs");

function map(tree) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-hoon-"));
  for (const [f, text] of Object.entries(tree)) {
    fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true });
    fs.writeFileSync(path.join(repo, f), text);
  }
  fs.mkdirSync(path.join(repo, ".atlas"));
  const model = { name: "h", root: { id: "w", kind: "world", name: "h", children: [{ id: "g", name: "G", paths: ["**"] }] } };
  fs.writeFileSync(path.join(repo, ".atlas", "model.json"), JSON.stringify(model));
  const r = spawnSync(process.execPath, [build, path.join(repo, ".atlas", "model.json"), "--no-history", "--no-source", "--out", path.join(repo, "out.html")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const data = JSON.parse(fs.readFileSync(path.join(repo, "out.html"), "utf8").match(/const DATA=(.*?)<\/script>/s)[1].trim().replace(/;$/, ""));
  fs.rmSync(repo, { recursive: true, force: true });
  const edges = new Set(data.edges.map((e) => `${e.s}>${e.t}`));
  const node = (p) => data.nodes.find((n) => n.path === p);
  return { edges, node };
}

const { edges, node } = map({
  "desk/desk.bill": ":~  %chat  ==\n",
  "desk/app/chat.hoon": [
    "::  Chat agent: stores messages and serves them.",
    "::",
    "/-  c=chat, *store,",
    "    gateway=steward-gateway",
    "/+  default-agent, dbug,  :: dbug is not in this desk",
    "    log=chat-log",
    "/=  fixture  /tests/fixture",
    "|%",
    "++  card  card:agent:gall",
    "--",
  ].join("\n"),
  "desk/sur/chat.hoon": "|%\n+$  message  @t\n--\n",
  "desk/sur/store.hoon": "|%\n+$  state  ~\n--\n",
  "desk/sur/steward/gateway.hoon": "|%\n+$  hop  ~\n--\n",
  "desk/lib/chat-log.hoon": "/-  chat\n|%\n++  add  |=(@t ~)\n--\n",
  "desk/lib/default-agent.hoon": "|%\n--\n",
  "desk/tests/fixture.hoon": "~\n",
  "other/lib/chat.hoon": "|%\n--\n",
});

test("/- and /+ names resolve inside the desk, faces and stars included", () => {
  for (const t of ["desk/sur/chat.hoon", "desk/sur/store.hoon", "desk/lib/default-agent.hoon", "desk/lib/chat-log.hoon"])
    assert.ok(edges.has(`f:desk/app/chat.hoon>f:${t}`), t);
  assert.ok(edges.has("f:desk/lib/chat-log.hoon>f:desk/sur/chat.hoon"));
  assert.ok(!edges.has("f:desk/app/chat.hoon>f:other/lib/chat.hoon"), "another desk's file is not an import");
});

test("dashes fall back to folders, as Ford does", () => {
  assert.ok(edges.has("f:desk/app/chat.hoon>f:desk/sur/steward/gateway.hoon"));
});

test("/= takes a path from the desk root", () => {
  assert.ok(edges.has("f:desk/app/chat.hoon>f:desk/tests/fixture.hoon"));
});

test("the opening :: comment is the file's summary", () => {
  assert.equal(node("desk/app/chat.hoon").summary, "Chat agent: stores messages and serves them.");
});
