import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from '@/App';

describe('TinkerTrack Application Shell', () => {
  it('renders institutional branding, navigation, and overview header', async () => {
    render(<App />);

    // Institutional branding
    expect(screen.getAllByText('TinkerTrack').length).toBeGreaterThan(0);
    expect(screen.getByText('Electronics Inventory')).toBeInTheDocument();

    // Core navigation items in sidebar
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Component Inventory')).toBeInTheDocument();
    expect(screen.getByText('Borrow Requests')).toBeInTheDocument();
    expect(screen.getByText('Transactions & Audit')).toBeInTheDocument();

    // Heading on dashboard
    await waitFor(() => {
      expect(screen.getByText('Electronics Lab Overview')).toBeInTheDocument();
    });
  });
});

