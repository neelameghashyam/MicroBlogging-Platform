import { Bookmark, Compass, House, KeyRound, LayoutDashboard, ShieldCheck, SquarePen, User, Users } from 'lucide-react';

// "short" is the label on the mobile bottom bar; items without it go in the mobile menu
const items = [
    { to: '/my-feed', label: 'My Feed', short: 'Feed', icon: House },
    { to: '/allPosts', label: 'Explore', short: 'Explore', icon: Compass },
    { to: '/post-creation', label: 'Create Post', short: 'Create', icon: SquarePen },
    { to: '/allProfiles', label: 'Discover People', short: 'People', icon: Users },
    { to: '/profile', label: 'My Profile', short: 'Profile', icon: User },
    { to: '/saved', label: 'Saved Posts', icon: Bookmark },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/listUsers', label: 'User Management', icon: ShieldCheck, roles: ['admin', 'moderator'] },
    { to: '/resetPassword', label: 'Reset Password', icon: KeyRound },
];

export const navItemsFor = (role) => items.filter(item => !item.roles || item.roles.includes(role));
