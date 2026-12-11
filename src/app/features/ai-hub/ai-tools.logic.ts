// Page #67 logic   |   Owner: Wadea
// Plain functions for the AI tools page: no Angular, easy to test.
import { AI_TOOLS, GROUP_ORDER, type AiTool, type ToolAccess, type ToolGroup } from './ai-tools.data';

export interface ToolUser {
  isSignedIn: boolean;
  role: string | null;
}

const COMPANY_ROLES = ['company', 'provider'];

/** Can this user use the tool right now? (The route guard still decides; this only explains it on the card.) */
export function canUseTool(access: ToolAccess, user: ToolUser): boolean {
  if (access === 'anyone') return true;
  if (!user.isSignedIn) return false;
  if (access === 'login') return true;
  return user.role !== null && COMPANY_ROLES.includes(user.role);
}

/** The short note under a card. Empty when the user can use the tool. */
export function accessNote(access: ToolAccess, user: ToolUser): string {
  if (canUseTool(access, user)) return '';
  if (!user.isSignedIn) return access === 'company' ? 'Log in with a company account to use it' : 'Log in to use it';
  return 'For companies and providers';
}

/**
 * Should the card have a working Open link? A guest always does (the login page opens first and brings them back).
 * A signed-in user without the right account does not: the guard would only send them home without a word.
 */
export function canOpenTool(access: ToolAccess, user: ToolUser): boolean {
  if (!user.isSignedIn) return true;
  return canUseTool(access, user);
}

/** The words that say who can use a tool, shown as a small label. */
export function accessLabel(access: ToolAccess): string {
  if (access === 'anyone') return 'Open to everyone';
  if (access === 'login') return 'Needs a login';
  return 'Companies and providers';
}

export function toolsOfGroup(group: ToolGroup, tools: AiTool[] = AI_TOOLS): AiTool[] {
  return tools.filter((tool) => tool.group === group);
}

/** Only the groups that have at least one tool, in the order of the page. */
export function visibleGroups(tools: AiTool[] = AI_TOOLS): ToolGroup[] {
  return GROUP_ORDER.filter((group) => toolsOfGroup(group, tools).length > 0);
}

/** The tools whose title or sentence contain the text (empty text shows everything). */
export function filterTools(text: string, tools: AiTool[] = AI_TOOLS): AiTool[] {
  const words = text.trim().toLowerCase();
  if (words === '') return tools;
  return tools.filter((tool) => `${tool.title} ${tool.summary}`.toLowerCase().includes(words));
}
