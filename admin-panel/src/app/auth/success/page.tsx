'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

function AuthSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuth = () => {
      const token = searchParams.get('token');
      const userStr = searchParams.get('user');

      if (token && userStr) {
        try {
          const user = JSON.parse(decodeURIComponent(userStr));
          
          // Store token and user info
          localStorage.setItem('token', token);
          localStorage.setItem('user', JSON.stringify(user));
          
          toast.success('Login successful!');
          router.push('/');
        } catch (err) {
          console.error('Error parsing user data:', err);
          setError('Failed to process login data.');
          setTimeout(() => router.push('/login'), 2000);
        }
      } else {
        setError('Missing authentication tokens.');
        setTimeout(() => router.push('/login'), 2000);
      }
    };

    handleAuth();
  }, [searchParams, router]);

  return (
    <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden">
      <div className="h-2 bg-orange-600" />
      <CardHeader className="space-y-1 items-center">
        <CardTitle className="text-2xl font-bold">Authenticating</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center py-8">
        {error ? (
          <p className="text-red-500 text-center">{error}<br/>Redirecting to login...</p>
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
