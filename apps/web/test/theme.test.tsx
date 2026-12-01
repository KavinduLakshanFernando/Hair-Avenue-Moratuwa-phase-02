import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import * as React from 'react';
import { ThemeProvider, useTheme, ThemeToggle } from '@/features/theme';

function TestConsumer() {
  const { theme, resolvedTheme, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button data-testid="toggle-btn" onClick={toggleTheme}>
        Toggle
      </button>
      <ThemeToggle variant="pill" />
    </div>
  );
}

describe('Theme Feature & Cashier Portal Theme Toggle', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('1. ThemeProvider defaults to light theme and toggles to dark', () => {
    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme').textContent).toBe('light');
    expect(screen.getByTestId('resolved').textContent).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    // Click toggle button
    fireEvent.click(screen.getByTestId('toggle-btn'));

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('resolved').textContent).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('hair_avenue_theme')).toBe('dark');

    // Click toggle again to return to light
    fireEvent.click(screen.getByTestId('toggle-btn'));

    expect(screen.getByTestId('theme').textContent).toBe('light');
    expect(screen.getByTestId('resolved').textContent).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('hair_avenue_theme')).toBe('light');
  });

  it('2. ThemeProvider restores stored dark theme from localStorage on load', () => {
    localStorage.setItem('hair_avenue_theme', 'dark');

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('resolved').textContent).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('3. ThemeToggle pill button renders label and toggles on click', () => {
    render(
      <ThemeProvider>
        <ThemeToggle variant="pill" />
      </ThemeProvider>,
    );

    const toggle = screen.getByRole('button', { name: /Switch to Dark Theme/i });
    expect(toggle).toBeDefined();
    expect(screen.getByText(/Light Mode/i)).toBeDefined();

    // Toggle to Dark
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: /Switch to Light Theme/i })).toBeDefined();
    expect(screen.getByText(/Dark Mode/i)).toBeDefined();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('4. ThemeToggle icon variant renders accessible button', () => {
    render(
      <ThemeProvider>
        <ThemeToggle variant="icon" />
      </ThemeProvider>,
    );

    const toggle = screen.getByRole('button', { name: /Switch to Dark Theme/i });
    expect(toggle).toBeDefined();

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /Switch to Light Theme/i })).toBeDefined();
  });
});
