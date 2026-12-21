import { useState } from 'react';
import { SearchX, Users } from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import UserCard from '../components/people/UserCard';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PageHeader from '../components/ui/PageHeader';
import SearchInput from '../components/ui/SearchInput';
import styles from './AllProfiles.module.css';

export default function AllProfiles() {
    const { others, status, reload } = usePeople();
    const [search, setSearch] = useState('');
    const term = search.trim().toLowerCase();
    const results = others.filter(p => [p.userName, p.bio].some(text => text?.toLowerCase().includes(term)));

    return (
        <>
            <PageHeader title="Discover People" description="Find people to follow and fill your feed." />
            <SearchInput label="Search by name or bio" value={search} onChange={setSearch} />
            {status === 'loading' && <LoadingSkeleton lines={1} />}
            {status === 'error' && <ErrorState title="Couldn't load people" message="Check your connection and try again." onRetry={reload} />}
            {status === 'ready' && results.length > 0 && (
                <div className={styles.grid}>
                    {results.map(person => <UserCard key={person._id} person={person} />)}
                </div>
            )}
            {status === 'ready' && results.length === 0 && (term ? (
                <EmptyState icon={SearchX} title="No one found" action={<Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>}>
                    Try a different name.
                </EmptyState>
            ) : <EmptyState icon={Users} title="No one else is here yet">New members will appear here.</EmptyState>)}
        </>
    );
}
