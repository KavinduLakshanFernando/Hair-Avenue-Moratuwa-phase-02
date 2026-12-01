import { SetMetadata } from '@nestjs/common';

export const SKIP_MUTATION_AUDIT_KEY = 'skipMutationAudit';

/** Opt out of the global HTTP mutation audit interceptor (e.g. high-volume health probes). */
export const SkipMutationAudit = () => SetMetadata(SKIP_MUTATION_AUDIT_KEY, true);