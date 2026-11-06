import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ResultsChart from './ResultsChart';
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    width: 600,
    height: 240,
    top: 0,
    left: 0,
    bottom: 240,
    right: 600,
    toJSON: () => ({}),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('renders an actual Recharts SVG bar chart with an accessible description', () => {
  const { container } = render(
    <ResultsChart
      question="Choose"
      total={3}
      choices={[
        { choice_id: 'a', choice_text: 'A', count: 2, percentage: 66.7 },
        { choice_id: 'b', choice_text: 'B', count: 0, percentage: 0 },
      ]}
    />,
  );
  expect(
    screen.getByRole('img', { name: /Bar chart for Choose/ }),
  ).toBeInTheDocument();
  expect(container.querySelector('svg.recharts-surface')).not.toBeNull();
  expect(container.querySelector('.recharts-bar')).not.toBeNull();
});
it('does not render an empty chart when there are no choices', () => {
  const { container } = render(
    <ResultsChart question="Empty" total={0} choices={[]} />,
  );
  expect(container).toBeEmptyDOMElement();
});
