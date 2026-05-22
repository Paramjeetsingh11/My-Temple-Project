'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, ExternalLink, Loader2 } from 'lucide-react';
import { PUBLIC_APP_URL, redirectToUnifiedLogin } from '@/lib/auth-storage';

export default function LoginPage() {
  useEffect(() => {
    const timer = window.setTimeout(() => redirectToUnifiedLogin(), 600);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md border-none shadow-2xl overflow-hidden">
        <div className="h-2 bg-orange-600" />
        <CardHeader className="space-y-1 items-center">
          <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mb-4">
            <Building2 className="w-6 h-6 text-orange-600" />
          </div>
          <CardTitle className="text-2xl font-bold">Platform Login</CardTitle>
          <CardDescription>
            Authentication has moved to the unified public login.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-center text-sm text-gray-500">
            <Loader2 className="w-4 h-4 mr-2 animate-spin text-orange-600" />
            Redirecting to {PUBLIC_APP_URL}/login
          </div>
          <Button
            type="button"
            className="w-full bg-orange-600 hover:bg-orange-700 text-white h-11"
            onClick={() => redirectToUnifiedLogin()}
          >
            Continue to Unified Login
            <ExternalLink className="w-4 h-4 ml-2" />
          </Button>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 text-center text-sm text-gray-500">
          <p>Trustees are activated only after Super Admin verification.</p>
        </CardFooter>
      </Card>
    </div>
  );
}
