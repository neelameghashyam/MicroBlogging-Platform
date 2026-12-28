import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import PostCard from '../components/posts/PostCard';
import AuthContext from '../context/AuthContext';
import { api } from '../utils/api';
import usePosts from './usePosts';
import useTheme from './useTheme';

vi.mock('../utils/api', () => ({ PAGE_SIZE: 10, api: { put: vi.fn(), delete: vi.fn() }, getErrorMessage: (err, text) => text, fileUrl: () => null }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../context/PeopleContext', () => ({ usePeople: () => ({ userId: 'me' }), usePerson: () => ({ name: 'Ann' }) }));

const wrapper = ({ children }) => (
    <MemoryRouter><AuthContext.Provider value={{ state: { user: { _id: 'me', role: 'user' } } }}>{children}</AuthContext.Provider></MemoryRouter>
);
const post = (id, saved) => ({ _id: id, user: 'ann', title: `Post ${id}`, body: 'text', likes: [], comments: [], createdAt: new Date().toISOString(), saved });

describe('saving posts', () => {
    const start = async (options) => {
        const load = async () => [post('a', false), post('b', true)];
        const { result } = renderHook(() => usePosts(load, options), { wrapper });
        await waitFor(() => expect(result.current.status).toBe('ready'));
        return result;
    };
    const saved = (result) => result.current.posts.map(p => [p._id, p.saved]);

    it('saves and unsaves', async () => {
        const result = await start();
        await act(() => result.current.actions.toggleSave(result.current.posts[0]));
        await act(() => result.current.actions.toggleSave(result.current.posts[1]));
        expect(api.put).toHaveBeenCalledWith('/api/post/save/a');
        expect(api.delete).toHaveBeenCalledWith('/api/post/save/b');
        expect(saved(result)).toEqual([['a', true], ['b', false]]);
    });

    it('puts the bookmark back when the server refuses', async () => {
        api.put.mockRejectedValue(new Error('down'));
        const result = await start();
        await act(() => result.current.actions.toggleSave(result.current.posts[0]));
        expect(saved(result)[0]).toEqual(['a', false]);
        expect(toast.error).toHaveBeenCalled();
    });

    it('takes an unsaved post off the saved page', async () => {
        const result = await start({ savedOnly: true });
        await act(() => result.current.actions.toggleSave(result.current.posts[1]));
        expect(saved(result)).toEqual([['a', false]]);
    });
});

describe('PostCard', () => {
    it('links to the author and the post, and copies the link', async () => {
        const user = userEvent.setup();
        render(<PostCard post={post('a', false)} actions={{}} />, { wrapper });
        expect(screen.getByRole('link', { name: 'Ann' })).toHaveAttribute('href', '/people/ann');
        expect(screen.getByRole('link', { name: 'Post a' })).toHaveAttribute('href', '/post/a');
        await user.click(screen.getByRole('button', { name: 'Copy link to post' }));
        expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/post/a`);
        expect(toast.success).toHaveBeenCalledWith('Link copied.');
    });
});

describe('useTheme', () => {
    it('switches the page and remembers the choice', () => {
        const { result } = renderHook(() => useTheme());
        expect(result.current.theme).toBe('light');
        act(() => result.current.toggleTheme());
        expect(result.current.theme).toBe('dark');
        expect(document.documentElement.dataset.theme).toBe('dark');
        expect(localStorage.getItem('theme')).toBe('dark');
        act(() => result.current.toggleTheme());
        expect(document.documentElement.dataset.theme).toBe('light');
    });
});
