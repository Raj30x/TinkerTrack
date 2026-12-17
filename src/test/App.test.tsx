import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import App from '@/app/App';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/router';
import { supabase } from '@/lib/supabase';

// Mock Supabase authentication session for application shell tests
vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  const mockSession = {
    user: {
      id: 'usr-admin-test',
      email: 'admin@university.edu',
      user_metadata: {
        full_name: 'Dr. Lab Director',
        role: 'admin',
      },
      created_at: '2026-01-01T00:00:00Z',
    },
  };

  return {
    ...actual,
    isSupabaseConfigured: true,
    supabase: {
      ...actual.supabase,
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: mockSession },
          error: null,
        }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn().mockResolvedValue({ error: null }),
        resetPasswordForEmail: vi.fn(),
        updateUser: vi.fn(),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: 'usr-admin-test',
                email: 'admin@university.edu',
                full_name: 'Dr. Lab Director',
                role: 'admin',
                department: 'Electrical Engineering',
                student_or_staff_id: 'FAC-2026-001',
                phone: null,
                created_at: '2026-01-01T00:00:00Z',
                updated_at: '2026-01-01T00:00:00Z',
              },
              error: null,
            }),
          }),
          order: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      }),
    },
  };
});

describe('TinkerTrack Application Shell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('clears a deleted user session without trying to recreate the profile', async () => {
    const lookup = supabase.from('profiles').select('*').eq('id', 'usr-admin-test');
    vi.mocked(supabase.from).mockClear();
    vi.mocked(lookup.maybeSingle).mockResolvedValueOnce({
      success: true, data: null, error: null, count: null, status: 200, statusText: 'OK',
    });
    const router = createMemoryRouter(routes, { initialEntries: ['/inventory'] });
    render(<AppProviders><RouterProvider router={router} /></AppProviders>);
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }));
    expect(await screen.findByText('Student Portal')).toBeVisible();
    expect(supabase.from).toHaveBeenCalledTimes(1);
  });

  it('introduces the college-wide lab and links to its official page', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({ data: { session: null }, error: null });
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<AppProviders><RouterProvider router={router} /></AppProviders>);
    expect(await screen.findByRole('heading', { name: 'AICTE IDEA Lab' })).toBeVisible();
    expect(screen.getByText(/students from every department/i)).toBeVisible();
    expect(screen.getByRole('link', { name: /explore the AICTE IDEA Lab/i })).toHaveAttribute(
      'href', 'https://www.moderncoe.edu.in/aicte-idea-lab'
    );
  });

  it('shows a public 404 with recovery links for an unknown nested URL', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({ data: { session: null }, error: null });
    const router = createMemoryRouter(routes, { initialEntries: ['/missing/board'] });
    render(<AppProviders><RouterProvider router={router} /></AppProviders>);
    expect(await screen.findByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(router.state.location.pathname).toBe('/missing/board');
  });

  it('offers dashboard and inventory links for a signed-in 404', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/missing'] });
    render(<AppProviders><RouterProvider router={router} /></AppProviders>);
    expect(await screen.findByRole('link', { name: 'Back to dashboard' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'View inventory' })).toHaveAttribute('href', '/inventory');
  });

  it('renders app branding, navigation, and overview header when authenticated', async () => {
    render(<App />);

    // Wait for auth initialization and application shell to mount
    await waitFor(() => {
      expect(screen.getAllByText('TinkerTrack').length).toBeGreaterThan(0);
      expect(screen.getByText('AICTE IDEA Lab')).toBeInTheDocument();
    });

    // Core navigation items in sidebar (Dashboard also appears as page title in header)
    expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Component Inventory').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Borrowing Requests').length).toBeGreaterThan(0);
    expect(screen.getAllByText('User Management').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Reports & Audit').length).toBeGreaterThan(0);

    // Heading on dashboard - Check for Lab Health section which is always present
    await waitFor(() => {
      expect(screen.getByText('Lab Health')).toBeInTheDocument();
    });
  });

  it('redirects from /requests to /borrowing for authenticated sessions', async () => {
    const memoryRouter = createMemoryRouter(routes, {
      initialEntries: ['/requests'],
    });

    render(
      <AppProviders>
        <RouterProvider router={memoryRouter} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Borrowing Requests').length).toBeGreaterThan(0);
    });
  });

  it('shows the public homepage and student registration link to a signed-out visitor at /', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({ data: { session: null }, error: null });
    const memoryRouter = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<AppProviders><RouterProvider router={memoryRouter} /></AppProviders>);

    expect(await screen.findByRole('link', { name: /create student account/i }))
      .toHaveAttribute('href', '/register/student');
    expect(screen.getByText('Developed by Team R2Duo')).toBeInTheDocument();
  });

  it('redirects unauthenticated access attempt to the login screen', async () => {
    // Temporarily mock getSession returning null
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
      data: { session: null },
      error: null,
    });

    const memoryRouter = createMemoryRouter(routes, {
      initialEntries: ['/inventory'],
    });

    render(
      <AppProviders>
        <RouterProvider router={memoryRouter} />
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByText('Student Portal')).toBeInTheDocument();
      expect(screen.getByText('Email address')).toBeInTheDocument();
    });
  });
});
