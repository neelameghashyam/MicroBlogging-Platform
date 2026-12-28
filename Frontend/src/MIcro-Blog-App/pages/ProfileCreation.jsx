import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import { usePeople } from '../context/PeopleContext';
import ProfileForm from '../components/people/ProfileForm';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PageHeader from '../components/ui/PageHeader';

export default function ProfileCreation() {
    const { handleProfileCreation } = useContext(AuthContext);
    const { me, status, reload } = usePeople();

    const handleSubmit = async (formData) => {
        const result = await handleProfileCreation(formData);
        if (result.ok) await reload();
        return result;
    };

    if (status === 'loading') return <LoadingSkeleton count={1} />;
    if (me) return <Navigate to="/profile" replace />;

    return (
        <>
            <PageHeader title="Set up your profile" description="Add a name, a picture and a few words about yourself." />
            <ProfileForm submitLabel="Create profile" onSubmit={handleSubmit} />
        </>
    );
}
