import { execSync } from "node:child_process";
import axios from "axios";
import { WaitingProc } from "./utils";

// As in mailhog_test_auth
const MAILHOG_AUTH = { username: "test", password: "test" };

/**
 * The backend used by all integration tests: a freshly created test database,
 * with PostgREST, the dispatcher and MailHog running against it.
 */
export class TestBackend {
  private processes: WaitingProc[] = [];

  /** `populate` adds initial data; it also runs after each reset. */
  constructor(private populate?: () => Promise<void>) {}

  async start() {
    // Recreating the database also drops the roles of its members, guilds and
    // quests, so this works even if the previous run was interrupted.
    execSync(
      "./scripts/initial_setup.py --test sensecraft_test --no-create-development --no-create-production --dropdb",
    );
    execSync("./scripts/db_updater.py -d test init");
    execSync("./scripts/db_updater.py -d test deploy");
    this.processes = [
      new WaitingProc(
        "postgrest",
        ["postgrest_test.conf"],
        "listening on",
        false,
        "SIGKILL",
      ),
      new WaitingProc("node", ["dispatcher/main.js", "test"]),
      new WaitingProc(
        "MailHog",
        ["-auth-file", "mailhog_test_auth"],
        "Creating API v2",
      ),
    ];
    await Promise.all(this.processes.map((wp) => wp.ready()));
    await this.populate?.();
  }

  async stop() {
    await Promise.all(this.processes.map((wp) => wp.terminate()));
    this.processes = [];
    if (!process.env.NOREVERT)
      execSync("./scripts/db_updater.py -d test revert");
  }

  /** Return to the state we had after `start`, without restarting anything. */
  async reset() {
    execSync(
      "./scripts/db_updater.py -d test run_sql -f scripts/delete_all_data.sql",
    );
    await axios.delete("http://127.0.0.1:8025/api/v1/messages", {
      auth: MAILHOG_AUTH,
    });
    await this.populate?.();
  }
}
