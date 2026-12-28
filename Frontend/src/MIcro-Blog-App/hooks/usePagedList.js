import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { getErrorMessage, PAGE_SIZE } from '../utils/api';

// Loads a list one page at a time. load(skip) returns the items after the first "skip".
// Wrap "load" in useCallback: the list starts again when it changes.
export default function usePagedList(load) {
    const [items, setItems] = useState([]);
    const [status, setStatus] = useState('loading');
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const latestRequest = useRef(0);

    const reload = useCallback(async () => {
        const request = ++latestRequest.current;
        setStatus(current => (current === 'ready' ? current : 'loading'));
        try {
            const data = await load(0);
            if (request !== latestRequest.current) return;
            setItems(data);
            setHasMore(data.length === PAGE_SIZE);
            setStatus('ready');
        } catch (err) {
            console.error('Error loading list:', err);
            if (request === latestRequest.current) setStatus('error');
        }
    }, [load]);

    useEffect(() => {
        reload();
    }, [reload]);

    const loadMore = async () => {
        const request = latestRequest.current;
        setLoadingMore(true);
        try {
            // Counting what is on the page keeps the next page right after something was removed
            const data = await load(items.length);
            if (request !== latestRequest.current) return;
            // New items may have shifted the list, so skip any already shown
            setItems(list => [...list, ...data.filter(item => !list.some(shown => shown._id === item._id))]);
            setHasMore(data.length === PAGE_SIZE);
        } catch (err) {
            toast.error(getErrorMessage(err, 'Could not load more.'));
        } finally {
            setLoadingMore(false);
        }
    };

    return { items, setItems, status, reload, hasMore, loadMore, loadingMore };
}
