import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';

export default function Forbidden() {
    return (
        <AuthLayout title="You don't have access" description="This page is only for admins and moderators.">
            <Button to="/my-feed">Go to My Feed</Button>
        </AuthLayout>
    );
}
