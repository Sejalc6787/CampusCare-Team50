import { RouteGuard } from '@/components/auth/route-guard';
import { ProfileView } from '@/features/profile/profile-view';

export default function ProfilePage() {
  return (
    <RouteGuard>
      <ProfileView />
    </RouteGuard>
  );
}
