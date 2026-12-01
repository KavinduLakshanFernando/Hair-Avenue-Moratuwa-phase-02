import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-md border-slate-200 text-center shadow-md">
        <CardHeader className="space-y-3 pb-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <ShieldAlert size={32} />
          </div>
          <CardTitle className="text-xl font-bold text-slate-900">
            Access Restricted
          </CardTitle>
          <CardDescription className="text-sm text-slate-500">
            You do not have the required permissions to access this module or resource. Please contact your system administrator if you believe this is an error.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <Button
            onClick={() => navigate('/')}
            variant="outline"
            className="gap-2"
          >
            <ArrowLeft size={16} />
            <span>Return to Dashboard</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

