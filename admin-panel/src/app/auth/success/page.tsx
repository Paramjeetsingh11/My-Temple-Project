'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { clearStoredSession, getRoleRedirectPath, isStaffRole, normalizeRole } from '@/lib/auth-storage';
import { useAuth } from '@/context/AuthContext';

const decodeJwtRole = (value: string | null) => {
  try {
    const payload = value?.split?.('.')[1];
    if (!payload || typeof window === 'undefined') return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(window.atob(base64));
    return decoded.role || decoded.Role || decoded.userRole || decoded.user_type || decoded.accountType || null;
  } catch {
    return null;
  }
};

function AuthSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const { hydrating, setSession } = useAuth();

  useEffect(() => {
    if (hydrating) return;

    const handleAuth = () => {
      const token = searchParams.get('token');
      const userStr = searchParams.get('user');
      const redirect = searchParams.get('redirect');

      if (redirect === 'user_app') {
        setError('Opening the Tirtha Kshetra mobile app to continue.');
        return;
      }

      if (token && userStr) {
        try {
          const user = JSON.parse(decodeURIComponent(userStr));
          
          const role = normalizeRole(user.role);
          if (isStaffRole(role)) {
            // Fix: Store token via AuthContext to ensure state updates before redirect
            clearStoredSession();
            setSession(token, { ...user, role });
            
            console.log('AUTH ROLE:', user.role);
            console.log('JWT ROLE:', decodeJwtRole(token));
            console.log('STORED ROLE:', role);
            
            toast.success('Login successful!');
            
            const redirectTo = getRoleRedirectPath(role);
            console.log('REDIRECT TARGET:', redirectTo);
            
            // Short delay to ensure context propagates and localStorage settles
            setTimeout(() => {
              router.replace(redirectTo);
            }, 100);
          } else {
            // Normal user trying to log into admin panel
            toast.success('Redirecting to the app...');
            window.location.href = `tirthakshetra://auth/success?token=${token}&user=${encodeURIComponent(JSON.stringify(user))}`;
            setTimeout(() => {
              setError('Please open the Tirtha Kshetra mobile app to continue.');
            }, 1000);
          }
        } catch (err) {
          console.error('Error parsing user data:', err);
          setError('Failed to process login data.');
        }
      } else {
        setError('Missing authentication tokens. Please try logging in again.');
      }
    };

    handleAuth();
  }, [hydrating, searchParams, router, setSession]);

  return (
    <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden">
      <div className="h-2 bg-orange-600" />
      <CardHeader className="space-y-1 items-center">
        <CardTitle className="text-2xl font-bold">Authenticating</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center py-8">
        {error ? (
          <p className="text-red-500 text-center">{error}</p>
        ) : (
          <>
            <Loader2 className="w-12 h-12 text-orange-600 animate-spin mb-4" />
            <p className="text-gray-500 text-center">Completing your login securely...</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function AuthSuccessPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Suspense fallback={
        <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden">
          <CardContent className="flex justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
          </CardContent>
        </Card>
      }>
        <AuthSuccessContent />
      </Suspense>
    </div>
  );
}
