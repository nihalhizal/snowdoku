import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App.tsx'

test('renders the app heading', () => {
  render(<App />)

  // getByRole throws when the heading is missing or not exposed to assistive tech.
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Snowdoku')
})
