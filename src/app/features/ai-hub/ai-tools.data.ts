// Page #67 data   |   Owner: Wadea
// The list of the AI features shown on /ai. A new AI feature needs one new line here (and a route in app.routes.ts, which npm run scaffold makes).
// `access` must match the route guard of the feature in team/modules.json: anyone = public, login = signed-in users, company = company or provider.
export type ToolGroup = 'plan' | 'find' | 'help' | 'company';
export type ToolAccess = 'anyone' | 'login' | 'company';

export interface AiTool {
  slug: string;
  title: string;
  summary: string;
  group: ToolGroup;
  access: ToolAccess;
}

export const AI_TOOLS: AiTool[] = [
  // Plan your event
  { slug: 'event-designer', title: 'Event designer', summary: 'Tell us the event, guests, space and budget. Get a layout and the equipment to make it real.', group: 'plan', access: 'login' },
  { slug: 'room-scanner', title: 'Room scanner', summary: 'Upload photos of a hall and see where the stage, screens, lights and seats could go.', group: 'plan', access: 'login' },
  { slug: 'budget-planner', title: 'Budget planner', summary: 'Split your budget across venue, food, equipment and decor, and see where you go over.', group: 'plan', access: 'login' },
  { slug: 'schedule-generator', title: 'Schedule generator', summary: 'Give the start and end time, sessions and breaks. Get a program you can edit and save.', group: 'plan', access: 'login' },
  { slug: 'feasibility-analyzer', title: 'Feasibility check', summary: 'Check if your event works with your guests, budget and venue before you book.', group: 'plan', access: 'login' },
  { slug: 'layout-optimizer', title: 'Venue layout optimizer', summary: 'Find the best seating, stage and screen layout for the size of your venue.', group: 'plan', access: 'login' },
  { slug: 'risk-planner', title: 'Risk and backup planner', summary: 'See what could go wrong, such as late delivery or a cancelled supplier, and prepare a plan B.', group: 'plan', access: 'login' },
  { slug: 'sustainability-advisor', title: 'Sustainability advisor', summary: 'Greener choices for your event: reusable items, less waste, lower energy.', group: 'plan', access: 'login' },

  // Find and compare
  { slug: 'shopping-assistant', title: 'Shopping assistant', summary: 'Say what you need in your own words. We find real products, prices and companies for you.', group: 'find', access: 'login' },
  { slug: 'equipment-recommendation', title: 'Equipment recommendation', summary: 'Describe your event and get the list of equipment you need, with real offers.', group: 'find', access: 'anyone' },
  { slug: 'visual-search', title: 'Visual search', summary: 'Upload a photo of a chair, light or stage you liked and find similar items here.', group: 'find', access: 'anyone' },
  { slug: 'offer-comparison', title: 'Offer comparison', summary: 'Pick 2 to 5 offers and see which one is the best pick, and why.', group: 'find', access: 'anyone' },
  { slug: 'rental-advisor', title: 'Rent or buy?', summary: 'Compare the cost of renting and buying for your number of days and quantity.', group: 'find', access: 'anyone' },
  { slug: 'availability-assistant', title: 'Availability assistant', summary: 'Check if an item is free on your dates, and get alternatives or a split between companies.', group: 'find', access: 'anyone' },
  { slug: 'quote-analyzer', title: 'Quote and contract analyzer', summary: 'Paste a quote or contract. We pull out the key terms and hidden costs.', group: 'find', access: 'login' },

  // Get help
  { slug: 'customer-support', title: 'Customer support', summary: 'Ask about buying, renting, booking, delivery or cancelling and get pointed to the right page.', group: 'help', access: 'anyone' },

  // For companies and providers
  { slug: 'seller-assistant', title: 'Seller assistant', summary: 'Upload a product photo. Get a name, description, category, keywords and a starting price.', group: 'company', access: 'company' },
  { slug: 'image-enhancer', title: 'Product image enhancer', summary: 'Turn a plain product photo into a clean picture ready to sell.', group: 'company', access: 'company' },
  { slug: 'condition-checker', title: 'Condition checker', summary: 'Check a photo of your equipment for scratches or wear and get a first condition rating.', group: 'company', access: 'company' },
  { slug: 'package-builder', title: 'Package builder', summary: 'Build an event package with equipment and services and a total price you can edit.', group: 'company', access: 'company' },
  { slug: 'pricing-advisor', title: 'Pricing advisor', summary: 'Get a price suggestion from demand, season, stock and rental length.', group: 'company', access: 'company' },
];

export const GROUP_TITLES: Record<ToolGroup, { title: string; sentence: string }> = {
  plan: { title: 'Plan your event', sentence: 'From the first idea to the schedule and the plan B.' },
  find: { title: 'Find and compare', sentence: 'Get the right equipment at the right price.' },
  help: { title: 'Get help', sentence: 'A quick answer, any time.' },
  company: { title: 'For companies and providers', sentence: 'Sell faster with better listings and prices.' },
};

export const GROUP_ORDER: ToolGroup[] = ['plan', 'find', 'help', 'company'];
