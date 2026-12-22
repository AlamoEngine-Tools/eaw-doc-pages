import { expect, test } from 'vitest';
import HoverCard from '../../src/components/HoverCard.astro';
import { render } from './helpers';

test('HoverCard renders header, status and body slots', async () => {
  const html = await render(HoverCard, {}, { header: 'GameObjectType::Armor_Type', status: 'Since: 1.05', default: '<p>Body</p>' });
  expect(html).toContain('hover-card');
  expect(html).toContain('GameObjectType::Armor_Type');
  expect(html).toContain('Since: 1.05');
  expect(html).toContain('<p>Body</p>');
});

test('HoverCard omits the status and body wrappers when empty', async () => {
  const html = await render(HoverCard, {}, { header: 'x' });
  expect(html).not.toContain('hover-card__status');
  expect(html).not.toContain('hover-card__body');
});
