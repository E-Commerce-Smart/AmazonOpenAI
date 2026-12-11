import { describe, expect, it } from 'vitest';
import { AI_TOOLS, GROUP_ORDER } from './ai-tools.data';
import { accessLabel, accessNote, canOpenTool, canUseTool, filterTools, toolsOfGroup, visibleGroups } from './ai-tools.logic';

const GUEST = { isSignedIn: false, role: null };
const CUSTOMER = { isSignedIn: true, role: 'customer' };
const COMPANY = { isSignedIn: true, role: 'company' };
const PROVIDER = { isSignedIn: true, role: 'provider' };

describe('AI tools list', () => {
  it('has the 21 AI features, each once', () => {
    expect(AI_TOOLS).toHaveLength(21);
    expect(new Set(AI_TOOLS.map((tool) => tool.slug)).size).toBe(21);
  });

  it('puts every tool in a group of the page, and the company tools in the company group', () => {
    for (const tool of AI_TOOLS) expect(GROUP_ORDER).toContain(tool.group);
    const companyTools = AI_TOOLS.filter((tool) => tool.access === 'company').map((tool) => tool.slug).sort();
    expect(companyTools).toEqual(toolsOfGroup('company').map((tool) => tool.slug).sort());
    expect(companyTools).toEqual(['condition-checker', 'image-enhancer', 'package-builder', 'pricing-advisor', 'seller-assistant']);
  });

  it('keeps the guards of the app: public tools are open, the others need a login', () => {
    const open = AI_TOOLS.filter((tool) => tool.access === 'anyone').map((tool) => tool.slug).sort();
    expect(open).toEqual(['availability-assistant', 'customer-support', 'equipment-recommendation', 'offer-comparison', 'rental-advisor', 'visual-search']);
  });

  it('writes short text for every tool', () => {
    for (const tool of AI_TOOLS) {
      expect(tool.title.length).toBeGreaterThan(2);
      expect(tool.summary.length).toBeGreaterThan(20);
      expect(tool.summary.length).toBeLessThan(140);
    }
  });
});

describe('who can use a tool', () => {
  it('lets everyone use an open tool', () => {
    expect(canUseTool('anyone', GUEST)).toBe(true);
    expect(accessNote('anyone', GUEST)).toBe('');
  });

  it('asks a guest to log in', () => {
    expect(canUseTool('login', GUEST)).toBe(false);
    expect(accessNote('login', GUEST)).toBe('Log in to use it');
    expect(accessNote('company', GUEST)).toBe('Log in with a company account to use it');
  });

  it('lets a signed-in customer use a login tool but not a company tool', () => {
    expect(canUseTool('login', CUSTOMER)).toBe(true);
    expect(accessNote('login', CUSTOMER)).toBe('');
    expect(canUseTool('company', CUSTOMER)).toBe(false);
    expect(accessNote('company', CUSTOMER)).toBe('For companies and providers');
  });

  it('lets a company and a provider use a company tool', () => {
    expect(canUseTool('company', COMPANY)).toBe(true);
    expect(canUseTool('company', PROVIDER)).toBe(true);
    expect(accessNote('company', COMPANY)).toBe('');
  });

  it('names the access of a tool', () => {
    expect(accessLabel('anyone')).toBe('Open to everyone');
    expect(accessLabel('login')).toBe('Needs a login');
    expect(accessLabel('company')).toBe('Companies and providers');
  });
});

describe('which cards have an Open link', () => {
  it('gives a guest a link on every card, because the login page brings them back', () => {
    expect(canOpenTool('login', GUEST)).toBe(true);
    expect(canOpenTool('company', GUEST)).toBe(true);
  });

  it('gives a signed-in user a link only on the tools of their account', () => {
    expect(canOpenTool('login', CUSTOMER)).toBe(true);
    expect(canOpenTool('company', CUSTOMER)).toBe(false);
    expect(canOpenTool('company', COMPANY)).toBe(true);
  });
});

describe('groups and search', () => {
  it('shows the four groups in the order of the page', () => {
    expect(visibleGroups()).toEqual(['plan', 'find', 'help', 'company']);
  });

  it('hides a group that has no tool', () => {
    expect(visibleGroups(AI_TOOLS.filter((tool) => tool.group !== 'help'))).toEqual(['plan', 'find', 'company']);
  });

  it('shows everything for an empty search and finds a tool by a word of its title or sentence', () => {
    expect(filterTools('   ')).toHaveLength(21);
    expect(filterTools('BUDGET').map((tool) => tool.slug)).toContain('budget-planner');
    expect(filterTools('zzzz-nothing')).toEqual([]);
  });
});
