import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import usePagedList from '../hooks/usePagedList';
import { api, fetchNames } from '../utils/api';
import AuthContext from './AuthContext';
import { PeopleProvider, usePerson } from './PeopleContext';

vi.mock('../utils/api', () => ({ PAGE_SIZE: 2, api: { get: vi.fn(), put: vi.fn() }, fetchNames: vi.fn(), getErrorMessage: (err, text) => text }));

const Name = ({ id }) => <span>{id}={usePerson(id).name}</span>;

const renderNames = (ids) =>
    render(
        <AuthContext.Provider value={{ state: { user: { _id: 'me' } } }}>
            <PeopleProvider>{ids.map((id, i) => <Name key={i} id={id} />)}</PeopleProvider>
        </AuthContext.Provider>
    );

describe('usePerson', () => {
    it('looks up all names on the page in one request, each id once', async () => {
        api.get.mockResolvedValue({ data: { userName: 'My Name' } });
        fetchNames.mockResolvedValue([{ user: 'a', userName: 'Ann' }]);
        renderNames(['a', 'b', 'a', 'me']);
        expect(await screen.findAllByText('a=Ann')).toHaveLength(2);
        expect(screen.getByText('b=Unknown member')).toBeInTheDocument();
        expect(screen.getByText('me=My Name')).toBeInTheDocument();
        expect(fetchNames).toHaveBeenCalledTimes(1);
        expect(fetchNames).toHaveBeenCalledWith(['a', 'b']);
    });
});

describe('usePagedList', () => {
    const all = [1, 2, 3, 4, 5].map(n => ({ _id: n }));
    const ids = (result) => result.current.items.map(item => item._id);

    it('loads the next page after what is already shown, without duplicates', async () => {
        const load = vi.fn(async (skip) => all.slice(skip, skip + 2));
        const { result } = renderHook(() => usePagedList(load));
        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(ids(result)).toEqual([1, 2]);
        await act(() => result.current.loadMore());
        await act(() => result.current.loadMore());
        expect(ids(result)).toEqual([1, 2, 3, 4, 5]);
        expect(result.current.hasMore).toBe(false);
    });

    it('does not skip an item after one was removed', async () => {
        let server = [...all];
        const load = async (skip) => server.slice(skip, skip + 2);
        const { result } = renderHook(() => usePagedList(load));
        await waitFor(() => expect(result.current.status).toBe('ready'));
        server = server.filter(item => item._id !== 1);
        act(() => result.current.setItems(list => list.filter(item => item._id !== 1)));
        await act(() => result.current.loadMore());
        expect(ids(result)).toEqual([2, 3, 4]);
    });

    it('reports a failed first load', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const load = async () => { throw new Error('down'); };
        const { result } = renderHook(() => usePagedList(load));
        await waitFor(() => expect(result.current.status).toBe('error'));
    });
});
