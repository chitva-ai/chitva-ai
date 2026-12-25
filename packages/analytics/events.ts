/**
 * Everything Chitváài counts, in one list. Shared by the website and the Map.
 *
 * An event is here because it answers a question someone will act on; the questions are in
 * README.md. Values come from short, fixed lists. Never put in a parameter anything a person
 * typed, said or named, or anything that could tell one person from another. Don't name one
 * source, medium, campaign, term or content: Google uses those names for where a visit came from.
 *
 * page_view comes from analytics.ts; Google adds session_start, first_visit and user_engagement.
 */
export interface Events {
  /** A link to another page, to the Map or to another site. */
  link_click: { destination: string; area: string };
  /** A link to where people talk and build: GitHub, LinkedIn or email. What they do there is not known here. */
  community_click: { action: CommunityAction; area: string };
  /** The command palette was used to look for something. Never what was typed. */
  site_search: { result: 'opened' | 'none' | 'left' };
  /** Something on the page was tried. Counted once per page, however often it is used. */
  feature_use: { feature: Feature };
  /** Setup text for Chitanion MCP was copied. Its use is not counted: the server logs no arguments. */
  mcp_copy: { item: string };
  /** The question on /play was answered. Never the words, only whether a game fitted. */
  play_ask: { result: 'found' | 'none'; how: 'typed' | 'picked' };
  /** A round, or another way into a game, began. `way` is an id from the games' registry. */
  game_start: { game: string; way: string };
  /** One of the steps of a round was finished, counted from 1. */
  round_step: { game: string; way: string; step: number };
  round_complete: { game: string; way: string };
  /** Something was said to the Map, or it was asked for insights, and the AI answered. Never what was said. */
  map_turn: { input: 'typed' | 'voice' | 'sample' | 'insights'; result: 'drafts' | 'nothing' | 'limited' | 'failed' };
  /** A person decided on an AI draft. */
  map_decide: { decision: 'accept' | 'dismiss' };
  map_export: { format: 'markdown' | 'json' };
  /** A step of Chitanion's guided first run was applied, counted from 1. The third is the last. */
  guide_step: { step: number };
}

export type CommunityAction =
  | 'introduce' | 'suggest_idea' | 'explore_ideas' | 'discuss' | 'propose_work' | 'browse_work'
  | 'roadmap' | 'edit_document' | 'read_document' | 'view_source' | 'follow' | 'email';

export type Feature = 'origins' | '3d_view' | 'pronunciation' | 'add_node' | 'connect' | 'stage_session';

type Sent = { [E in keyof Events]: [E, Events[E]] }[keyof Events];

declare global {
  interface Window {
    chitvaaiEvents?: { push(event: Sent): unknown };
  }
}

/**
 * Says that something happened. It only adds to a list in memory, so it can't fail or slow
 * anything down; analytics.ts sends the list if the visitor agreed, and empties it if not.
 */
export function track<E extends keyof Events>(name: E, params: Events[E]): void {
  (window.chitvaaiEvents ??= [] as Sent[]).push([name, params] as unknown as Sent);
}
