import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useMembersStore } from '@/stores/members';
import { useQuestStore } from '@/stores/quests';
import { useRoleStore } from '@/stores/role';
import type { PublicMember, Role } from '@/types';

const MEMBER = 1;
const QUEST = 10;
const GUILD = 20;
const GAME_LEADER = 2;
const RESEARCHER = 3;

function castMemberAs(role_id: number) {
  useMembersStore().members = {
    [MEMBER]: {
      id: MEMBER,
      handle: 'leader',
      casting_role: [
        { member_id: MEMBER, quest_id: QUEST, guild_id: GUILD, role_id },
      ],
    } as unknown as PublicMember,
  };
}

describe('QuestStore - isGameLeaderForQuestInGuild', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useRoleStore().role = {
      [GAME_LEADER]: { id: GAME_LEADER, name: 'Game leader' } as Role,
      [RESEARCHER]: { id: RESEARCHER, name: 'Researcher' } as Role,
    };
  });

  it('recognises the game leader', () => {
    castMemberAs(GAME_LEADER);
    expect(
      useQuestStore().isGameLeaderForQuestInGuild(MEMBER, QUEST, GUILD),
    ).toBe(true);
  });

  it('rejects a member with another role', () => {
    castMemberAs(RESEARCHER);
    expect(
      useQuestStore().isGameLeaderForQuestInGuild(MEMBER, QUEST, GUILD),
    ).toBe(false);
  });

  it('rejects the game leader of another quest or guild', () => {
    castMemberAs(GAME_LEADER);
    const { isGameLeaderForQuestInGuild } = useQuestStore();
    expect(isGameLeaderForQuestInGuild(MEMBER, QUEST + 1, GUILD)).toBe(false);
    expect(isGameLeaderForQuestInGuild(MEMBER, QUEST, GUILD + 1)).toBe(false);
  });
});
