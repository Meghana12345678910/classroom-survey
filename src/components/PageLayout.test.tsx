import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import PageLayout from './PageLayout';

it('offers a keyboard skip link that focuses the main landmark', async () => {
  render(
    <PageLayout>
      <h1>Example</h1>
      <button>Continue</button>
    </PageLayout>,
  );
  const user = userEvent.setup();
  await user.tab();
  expect(
    screen.getByRole('link', { name: 'Skip to main content' }),
  ).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('main')).toHaveFocus();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
});
it('preserves page styling and accessible status content', () => {
  render(
    <PageLayout className="bg-white">
      <p role="status">Loading...</p>
    </PageLayout>,
  );
  expect(screen.getByRole('main')).toHaveClass('page-layout', 'bg-white');
  expect(screen.getByRole('status')).toHaveTextContent('Loading...');
});
