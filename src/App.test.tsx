import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from './App';

test('issue 1 AC7: the placeholder page shows the FretWise heading', () => {
  render(<App />);

  expect(screen.queryByRole('heading', { level: 1, name: 'FretWise' })).not.toBeNull();
});
