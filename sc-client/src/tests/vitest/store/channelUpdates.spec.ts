import AxiosMockAdapter from 'axios-mock-adapter';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '@/boot/axios';
import { useChannelStore } from '@/stores/channel';
import { useConversationStore } from '@/stores/conversation';
import type { ConversationNode } from '@/types';

const mockAxios = new AxiosMockAdapter(api);

function channelNode(id: number, ancestry: string, parent_id?: number) {
  return {
    id,
    ancestry,
    parent_id,
    guild_id: 1,
    meta: 'channel',
    title: `node ${id}`,
  } as unknown as ConversationNode;
}

async function receive(node: ConversationNode) {
  mockAxios.onGet('/conversation_node').reply(200, [node]);
  await useConversationStore().fetchConversationNode(node.id);
}

describe('Live updates of channels', () => {
  beforeEach(() => {
    mockAxios.reset();
    setActivePinia(createPinia());
    useChannelStore().$patch((state) => {
      state.channels = { 10: channelNode(10, '10') };
      state.channelData = { 10: { 10: channelNode(10, '10') } };
      state.currentChannel = 10;
    });
    useConversationStore().conversation = {};
  });

  it('adds a new channel, without opening it', async () => {
    await receive(channelNode(20, '20'));
    const channelStore = useChannelStore();
    expect(channelStore.channels[20]?.title).toBe('node 20');
    expect(channelStore.currentChannel).toBe(10);
    // left unloaded, so that its conversation is fetched when it is opened
    expect(channelStore.channelData[20]).toBeUndefined();
  });

  it('adds a reply to a loaded channel, not to the quest conversation', async () => {
    await receive(channelNode(11, '10.11', 10));
    expect(useChannelStore().getChannelNode(10, 11)?.title).toBe('node 11');
    expect(useConversationStore().conversation[11]).toBeUndefined();
  });

  it('ignores a reply to a channel that is not loaded', async () => {
    await receive(channelNode(21, '20.21', 20));
    const channelStore = useChannelStore();
    expect(channelStore.channelData[20]).toBeUndefined();
    expect(channelStore.currentChannel).toBe(10);
  });
});
