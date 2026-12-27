import { execSync } from "child_process";
import { axiosUtil, WaitingProc } from "./utils";

const processes: WaitingProc[] = [];

export const adminInfo = {
  name: "Admin",
  handle: "admin",
  password: "admin",
  email: "admin@example.com",
};

export async function mochaGlobalSetup() {
  execSync("./scripts/db_updater.py -d test init");
  execSync("./scripts/db_updater.py -d test deploy");
  processes.push(
    new WaitingProc(
      "postgrest",
      ["postgrest_test.conf"],
      "listening on",
      false,
      "SIGKILL",
    ),
  );
  processes.push(
    new WaitingProc(
      "MailHog",
      ["-auth-file", "mailhog_test_auth"],
      "Creating API v2",
    ),
  );
  processes.push(new WaitingProc("node", ["dispatcher/main.js", "test"]));
  await Promise.all(processes.map((wp) => wp.ready()));
  // first user will be admin
  await axiosUtil.call("create_member", adminInfo);
}

exports.mochaGlobalTeardown = async function () {
  await Promise.all(processes.map((wp) => wp.terminate()));
  if (!process.env.NOREVERT) execSync("./scripts/db_updater.py -d test revert");
};
