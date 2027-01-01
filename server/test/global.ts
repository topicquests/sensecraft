import { TestBackend } from "./backend";
import { axiosUtil } from "./utils";

export const adminInfo = {
  name: "Admin",
  handle: "admin",
  password: "admin",
  email: "admin@example.com",
};

const backend = new TestBackend(async () => {
  // first user will be admin
  await axiosUtil.call("create_member", adminInfo);
});

export async function mochaGlobalSetup() {
  await backend.start();
}

export async function mochaGlobalTeardown() {
  await backend.stop();
}
