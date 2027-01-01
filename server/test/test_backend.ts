/**
 * Runs the test backend until interrupted, for tests that live elsewhere.
 *
 *   tsx test/test_backend.ts           with an admin, quest and guild creator
 *   tsx test/test_backend.ts --empty   without any member
 *
 * `POST http://127.0.0.1:3099/reset`, or SIGHUP, returns the database to its
 * initial state. The former answers once this is done.
 */
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import process from "node:process";
import { TestBackend } from "./backend";
import { axiosUtil } from "./utils";

const CONTROL_PORT = 3099;

const adminInfo = {
  name: "Admin",
  handle: "admin",
  password: "admin",
  email: "admin@example.com",
};

const questCreatorInfo = {
  name: "Quest Creator",
  handle: "questCreator",
  password: "password",
  email: "questcreator@example.com",
};

const guildCreatorInfo = {
  name: "Guild Creator",
  handle: "guildCreator",
  password: "password",
  email: "guildcreator@example.com",
};

async function addMembers() {
  await axiosUtil.call("create_member", adminInfo);
  // auto confirmed and admin because first member
  await axiosUtil.call("create_member", questCreatorInfo);
  execSync(
    "python3 scripts/add_permissions.py -d test -c -u questCreator -p createQuest",
  );
  await axiosUtil.call("create_member", guildCreatorInfo);
  execSync(
    "python3 scripts/add_permissions.py -d test -c -u guildCreator -p createGuild",
  );
}

const backend = new TestBackend(
  process.argv.includes("--empty") ? undefined : addMembers,
);

// Start, resets and stop must not overlap
let queue: Promise<void> = Promise.resolve();
function enqueue(action: () => Promise<void>): Promise<void> {
  const result = queue.then(action);
  queue = result.catch(() => {});
  return result;
}

const control = createServer((req, res) => {
  if (req.method !== "POST" || req.url !== "/reset") {
    res.writeHead(404).end();
    return;
  }
  console.log("Resetting");
  enqueue(() => backend.reset()).then(
    () => {
      console.log("Ready");
      res.writeHead(204).end();
    },
    (error) => {
      console.error(error);
      res.writeHead(500).end(String(error));
    },
  );
});

let stopping = false;
function shutdown(signal: string) {
  // Ctrl-C can reach us twice: from the terminal, and through npm
  if (stopping) return;
  stopping = true;
  console.log(signal);
  control.close();
  enqueue(() => backend.stop()).then(
    () => {
      console.log("done");
      process.exit(0);
    },
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Used by client/features
process.on("SIGHUP", () => {
  console.log("SIGHUP");
  enqueue(() => backend.reset()).catch((error) => console.error(error));
});

enqueue(() => backend.start()).then(
  () => {
    if (stopping) return;
    // Listening means that the backend is ready
    control.listen(CONTROL_PORT, "127.0.0.1", () => console.log("Ready"));
  },
  async (error) => {
    console.error(error);
    await backend.stop().catch(() => {});
    process.exit(1);
  },
);
