import * as React from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { HealthDashboard } from './components/HealthDashboard';

export const HealthPage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="System Foundation & Health"
        description="Verify backend REST API status, Swagger OpenAPI integration, and PostgreSQL database connectivity."
      />
      <HealthDashboard />
    </div>
  );
};

