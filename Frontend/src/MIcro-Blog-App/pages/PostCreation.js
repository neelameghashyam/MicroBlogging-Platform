import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import PostComposer from '../components/posts/PostComposer';
import PageHeader from '../components/ui/PageHeader';

export default function PostCreation() {
    const navigate = useNavigate();

    const handlePublished = () => {
        toast.success('Post published.');
        navigate('/dashboard');
    };

    return (
        <>
            <PageHeader title="Create Post" description="Share an idea, a story or something you learned." />
            <PostComposer alwaysOpen onPublished={handlePublished} onCancel={() => navigate(-1)} />
        </>
    );
}
