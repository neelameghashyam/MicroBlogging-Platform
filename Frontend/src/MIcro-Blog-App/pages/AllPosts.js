import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SearchX, X } from 'lucide-react';
import useMediaQuery from '../hooks/useMediaQuery';
import usePosts from '../hooks/usePosts';
import PostList from '../components/posts/PostList';
import TrendingTopics from '../components/posts/TrendingTopics';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import SearchInput from '../components/ui/SearchInput';
import Tabs from '../components/ui/Tabs';
import { fetchPostsPage, fetchTopics } from '../utils/api';
import styles from './AllPosts.module.css';

const SORTS = [{ value: 'recent', label: 'Recent' }, { value: 'popular', label: 'Popular' }];

// Waits until typing pauses before searching
const useDebounced = (value, delay = 300) => {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const id = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(id);
    }, [value, delay]);
    return debounced;
};

// Search, topic and sorting run on the server, one page at a time
export default function AllPosts() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const topic = params.get('topic');
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('recent');
    const [topics, setTopics] = useState([]);
    // On desktop the right sidebar already lists topics
    const showTopics = !useMediaQuery('(min-width: 1200px)');
    const term = useDebounced(search.trim());

    useEffect(() => {
        if (!showTopics) return;
        fetchTopics(8).then(setTopics).catch(err => console.error('Error loading topics:', err));
    }, [showTopics]);

    const load = useCallback((page) => fetchPostsPage(page, { q: term, topic, sort }), [term, topic, sort]);
    const list = usePosts(load, { paged: true });

    const clearFilters = () => {
        setSearch('');
        navigate('/allPosts');
    };

    return (
        <>
            <PageHeader title="Explore" description="Find posts and topics from everyone on MicroBlog." />
            <SearchInput label="Search posts, keywords or authors" value={search} onChange={setSearch} />
            {showTopics && topics.length > 0 && <div className={styles.topics}><TrendingTopics topics={topics} active={topic} /></div>}
            <Tabs label="Sort posts" options={SORTS} value={sort} onChange={setSort} />
            {topic && (
                <p className={styles.filter}>
                    Showing posts about <strong>#{topic}</strong>
                    <Button variant="ghost" size="sm" icon={X} onClick={() => navigate('/allPosts')}>Clear</Button>
                </p>
            )}
            <PostList {...list} empty={
                term || topic ? (
                    <EmptyState icon={SearchX} title="No matching posts" action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}>
                        Try a different word or topic.
                    </EmptyState>
                ) : (
                    <EmptyState title="No posts yet" action={<Button to="/post-creation">Create a post</Button>}>Be the first to share something.</EmptyState>
                )
            } />
        </>
    );
}
