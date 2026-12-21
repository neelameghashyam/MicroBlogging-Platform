import { usePeople } from '../../context/PeopleContext';
import Button from '../ui/Button';

export default function FollowButton({ userId, name }) {
    const { isFollowing, isPending, toggleFollow } = usePeople();
    const following = isFollowing(userId);

    return (
        <Button size="sm" variant={following ? 'secondary' : 'primary'} loading={isPending(userId)}
            aria-label={following ? `Unfollow ${name}` : `Follow ${name}`} onClick={() => toggleFollow(userId)}>
            {following ? 'Unfollow' : 'Follow'}
        </Button>
    );
}
