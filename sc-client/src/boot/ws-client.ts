import { defineBoot } from '#q-app';
import { initWSClient } from '../wsclient';

declare const ws_url: string;

export default defineBoot(async (/* { app } */) => {
  initWSClient(ws_url);
});
