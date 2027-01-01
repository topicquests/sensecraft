declare module 'robust-websocket' {
  interface ShouldReconnect {
    (event: Event, ws: RobustWebSocket): number | false | null | undefined;
    handle1000?: boolean;
  }

  export default class RobustWebSocket extends WebSocket {
    constructor(
      url: string,
      protocols?: string | string[] | null,
      options?: { shouldReconnect?: ShouldReconnect },
    );
    readonly attempts: number;
  }
}
