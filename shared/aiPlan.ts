import { z } from 'zod';

export const PLAN_CATEGORIES = ['routine', 'indoor', 'low_emission'] as const;
export const AI_PLAN_SIZE = 5;
export type PlanCategory = typeof PLAN_CATEGORIES[number];

const itemSchema = z.object({
  title: z.string().trim().min(1).max(120),
  detail: z.string().trim().min(1).max(300),
  impact: z.string().trim().min(1).max(180),
  category: z.enum(PLAN_CATEGORIES),
});

export const PlanResponseSchema = z.object({
  items: z.array(itemSchema).length(AI_PLAN_SIZE).refine(
    (items) => new Set(items.map(({ category }) => category)).size === PLAN_CATEGORIES.length,
    'Include an action in each category.',
  ),
}).transform(({ items }) => ({
  items: items.map((item, index) => ({ ...item, id: 'action-' + (index + 1) })),
}));
