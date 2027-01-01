-- Return a test database to its state after deployment.
-- This uses DELETE because TRUNCATE does not fire the row triggers, which drop
-- the database roles of each member, guild and quest.

BEGIN;

-- These refer to roles and available roles with ON DELETE RESTRICT
DELETE FROM public.casting_role;
DELETE FROM public.casting;
DELETE FROM public.guild_member_available_role;

-- Nodes, play and membership data follow by cascade
DELETE FROM public.quests;
-- Guild channels have no quest
DELETE FROM public.conversation_node;
DELETE FROM public.guilds;
DELETE FROM public.members;

-- The base roles come from the deployment, so keep those
DELETE FROM public.role WHERE guild_id IS NOT NULL;

-- Tests rely on predictable ids, such as /quest/1
ALTER SEQUENCE public.members_id_seq RESTART;
ALTER SEQUENCE public.guilds_id_seq RESTART;
ALTER SEQUENCE public.quests_id_seq RESTART;
ALTER SEQUENCE public.conversation_node_id_seq RESTART;
ALTER SEQUENCE public.channel_roles_id_seq RESTART;

COMMIT;
