import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import App from '@/app/App';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/router';

describe('TinkerTrack Application Shell', () => {
  it('renders institutional branding, navigation, and overview header', async () => {
    render(<App />);

    // Institutional branding
    expect(screen.getAllByText('TinkerTrack').length).toBeGreaterThan(0);
    expect(screen.getByText('Electronics Inventory')).toBeInTheDocument();

    // Core navigation items in sidebar
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getAllByText('Component Inventory').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Borrowing Requests').length).toBeGreaterThan(0);
    expect(screen.getAllByText('User Management').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Reports & Audit').length).toBeGreaterThan(0);

    // Heading on dashboard
    await waitFor(() => {
      expect(screen.getByText('Electronics Lab Overview')).toBeInTheDocument();
    });
  });

  it('redirects from /requests to /borrowing seamlessly', async () => {
    const memoryRouter = createMemoryRouter(routes, {
      initialEntries: ['/requests'],
    });

    render(
      <AppProviders>
        <RouterProvider router={memoryRouter} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByText('Borrowing Operations Module')).toBeInTheDocument();
    });
  });
});
