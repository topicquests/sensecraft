import axios from "axios";
import { spawn } from "child_process";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import type { AxiosInstance, AxiosError, AxiosResponse } from "axios";
import type {
  PseudoNode,
  ConversationNode,
  Member,
  Role,
} from "../../client/src/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function enhanceError(err0: any) {
  if (axios.isAxiosError(err0)) {
    const err = err0 as AxiosError;
    const response: AxiosResponse | undefined = err.response;
    if (response) {
      err.message = `${err.message}: ${response.data.message}`;
      console.log(response.status, response.data.message);
    }
  }
}

export class WaitingProc {
  procname: string;
  proc: ChildProcessWithoutNullStreams;
  sentinel: string;
  echo: boolean | undefined;
  signal: NodeJS.Signals;
  constructor(
    command: string,
    params?: string[],
    sentinel?: string,
    echo?: boolean,
    signal?: NodeJS.Signals,
  ) {
    this.procname = command;
    this.proc = spawn(command, params);
    this.sentinel = sentinel ?? "Listening on";
    this.echo = echo;
    this.signal = signal ?? "SIGTERM";
  }
  async ready(): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let resolve: (v: any) => void;
    const ready = new Promise<void>((rs, reject) => {
      resolve = rs;
      this.proc.once("error", reject);
      this.proc.once("exit", (code, signal) =>
        reject(new Error(`${this.procname} exited early: ${code ?? signal}`)),
      );
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const wakeup = (data: any) => {
      data = data.toString();
      if (this.echo) console.log(this.procname, data);
      if (data.indexOf(this.sentinel) > -1) {
        setTimeout(resolve, 500);
      }
    };
    this.proc.stderr.on("data", wakeup);
    this.proc.stdout.on("data", wakeup);
    return ready;
  }
  send_signal(sig: NodeJS.Signals) {
    this.proc.kill(sig);
  }
  /** Resolves once the process is gone, and its database connections with it */
  async terminate(): Promise<void> {
    const { proc } = this;
    if (!proc.pid || proc.exitCode !== null || proc.signalCode !== null) return;
    const exited = new Promise<void>((resolve) =>
      proc.once("exit", () => resolve()),
    );
    this.send_signal(this.signal);
    await exited;
  }
}

const postgrest_operators = Object.fromEntries(
  [
    "eq",
    "gt",
    "gte",
    "lt",
    "lte",
    "neq",
    "like",
    "ilike",
    "is",
    "fts",
    "plfts",
    "phfts",
    "wfts",
    "cs",
    "cd",
    "ov",
    "sl",
    "sr",
    "nxr",
    "nxl",
    "adj",
    "not",
  ].map((x) => [x, true]),
);

export type multiId = { [id: string]: number | string };

class AxiosUtil {
  axios: AxiosInstance;
  constructor(baseURL: string) {
    this.axios = axios.create({ baseURL });
  }
  headers(
    token?: string,
    headers: { [key: string]: string } = {},
  ): { headers?: { [key: string]: string } } {
    if (token) headers.Authorization = `Bearer ${token}`;
    return Object.keys(headers).length ? { headers } : {};
  }

  as_params(id: multiId) {
    return Object.fromEntries(
      Object.entries(id).map(([key, value]) => [
        key,
        postgrest_operators[String(value).split(".")[0]]
          ? value
          : `eq.${value}`,
      ]),
    );
  }

  async get(path: string, id: multiId, token?: string) {
    const params = this.as_params(id);
    try {
      const response = await this.axios.get(path, {
        params,
        ...this.headers(token),
      });
      return response.data;
    } catch (error) {
      enhanceError(error);
      throw error;
    }
  }

  async delete(path: string, id: multiId, token?: string) {
    const params = this.as_params(id);
    try {
      const headers = this.headers(token, { Prefer: "return=representation" });
      const response = await this.axios.delete(path, { params, ...headers });
      return response.data;
    } catch (error) {
      enhanceError(error);
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async create(path: string, data: any, token?: string) {
    try {
      const headers = this.headers(token, { Prefer: "return=representation" });
      const params = { select: "*" }; // TODO: identify pkeys to only ask for them
      const response = await this.axios.post(path, data, {
        params,
        ...headers,
      });
      return response.data[0];
    } catch (error) {
      enhanceError(error);
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async update(path: string, id: multiId, data: any, token?: string) {
    try {
      const params = this.as_params(id);
      const headers = this.headers(token, { Prefer: "return=representation" });
      const response = await this.axios({
        method: "patch",
        url: path,
        data,
        params,
        ...headers,
      });
      return response.data;
    } catch (error) {
      enhanceError(error);
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async call(fn: string, params: any, token?: string, readonly = false) {
    try {
      if (readonly) {
        const response = await this.axios.get(`/rpc/${fn}`, {
          params,
          ...this.headers(token),
        });
        return response.data;
      } else {
        const response = await this.axios.post(
          `/rpc/${fn}`,
          params,
          this.headers(token),
        );
        return response.data;
      }
    } catch (error) {
      enhanceError(error);
      throw error;
    }
  }
}

export const axiosUtil = new AxiosUtil("http://127.0.0.1:3000");

export async function add_members(
  members: Partial<Member>[],
  adminToken: string,
) {
  const memberIds: { [handle: string]: number } = {};
  const memberTokens: { [handle: string]: string } = {};
  for (const member of members) {
    try {
      memberIds[member.handle as string] = await axiosUtil.call(
        "create_member",
        member,
        adminToken,
      );
      if (adminToken) {
        await axiosUtil.update(
          "members",
          { email: member.email! },
          { confirmed: true },
          adminToken,
        );
      }
      memberTokens[member.handle as string] = await axiosUtil.call(
        "get_token",
        {
          mail: member.email,
          pass: member.password,
        },
      );
    } catch (error) {
      console.error(error);
      break;
    }
  }
  return { memberIds, memberTokens };
}

export async function get_base_roles(adminToken: string): Promise<Role[]> {
  return await axiosUtil.get("role", {}, adminToken);
}

export function get_system_role_by_name(roles: Role[], name: string) {
  return roles.find((role) => role.name === name && role.guild_id === null);
}

export async function delete_members(
  memberIds: { [handle: string]: number },
  adminToken: string,
) {
  for (const memberId of Object.values(memberIds || {})) {
    await axiosUtil.delete("members", { id: memberId }, adminToken);
  }
}

export async function add_nodes(
  nodes: Partial<PseudoNode>[],
  quest_id: number,
  member_tokens: { [id: string]: string },
  node_ids: { [key: string]: number },
) {
  node_ids = node_ids || {};
  for (const nodeData of nodes) {
    const { id, creator_id, parent_id, guild_id, ...rest } = nodeData;
    const parent_dbid = parent_id ? node_ids[parent_id] : undefined;
    if (parent_id && !parent_dbid) {
      throw Error("missing parent");
    }
    const node: Partial<ConversationNode> = {
      parent_id: parent_dbid,
      ...rest,
      quest_id,
      guild_id: typeof guild_id == "string" ? parseInt(guild_id) : guild_id,
    };

    const member_token = creator_id ? member_tokens[creator_id] : undefined;
    // console.log(node);
    const id_data = await axiosUtil.create(
      "conversation_node",
      node,
      member_token,
    );
    if (id) node_ids[id] = parseInt(id_data.id);
  }
  return node_ids;
}

export async function delete_nodes(
  nodes: string[],
  node_ids: { [id: string]: number },
  adminToken: string,
) {
  for (const local_id of nodes) {
    const id = node_ids[local_id];
    await axiosUtil.delete("conversation_node", { id }, adminToken);
    delete node_ids[local_id];
  }
}
