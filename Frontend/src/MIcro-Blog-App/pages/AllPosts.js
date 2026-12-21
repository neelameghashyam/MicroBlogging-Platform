import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SearchX, X } from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import useMediaQuery from '../hooks/useMediaQuery';
import usePosts from '../hooks/usePosts';
import PostList from '../components/posts/PostList';
import TrendingTopics from '../components/posts/TrendingTopics';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import SearchInput from '../components/ui/SearchInput';
import Tabs from '../components/ui/Tabs';
import { fetchAllPosts } from '../utils/api';
import { countTopics, newestFirst, parseKeywords } from '../utils/format';
import styles from './AllPosts.module.css';

const SORTS = [{ value: 'recent', label: 'Recent' }, { value: 'popular', label: 'Popular' }];
const engagement = (post) => post.likes.length + post.comments.length;

export default function AllPosts() {
    const { nameOf } = usePeople();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const topic = params.get('topic');
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('recent');
    // On desktop the right sidebar already lists topics
    const showTopics = !useMediaQuery('(min-width: 1200px)');
    const { posts, ...list } = usePosts(useCallback(fetchAllPosts, []));

    const topics = useMemo(() => countTopics(posts).slice(0, 8), [posts]);
    const term = search.trim().toLowerCase();
    const results = posts
        .filter(post => !topic || parseKeywords(post.keywords).includes(topic))
        .filter(post => [post.title, post.body, post.keywords, nameOf(post.user)].some(text => text?.toLowerCase().includes(term)))
        .sort((a, b) => (sort === 'popular' ? engagement(b) - engagement(a) : 0) || newestFirst(a, b));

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
            <PostList key={`${topic}|${term}|${sort}`} posts={results} {...list} empty={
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
