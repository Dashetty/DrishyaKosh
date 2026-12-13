export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, options: { status: number; code: string; cause?: unknown }) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.status = options.status;
    this.code = options.code;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Sign in to Curator Studio to continue') {
    super(message, { status: 401, code: 'UNAUTHORIZED' });
    this.name = 'UnauthorizedError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, { status: 400, code: 'VALIDATION_ERROR' });
    this.name = 'ValidationError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, { status: 409, code: 'CONFLICT' });
    this.name = 'ConflictError';
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, { status: 404, code: 'NOT_FOUND' });
    this.name = 'NotFoundError';
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message: string) {
    super(message, { status: 503, code: 'SERVICE_UNAVAILABLE' });
    this.name = 'ServiceUnavailableError';
  }
}

/**
 * Translate Postgres / PostgREST errors into safe, user-facing AppErrors
 * without exposing raw SQL, constraints, or schema internals.
 */
export function mapDatabaseError(error: {
  code?: string;
  message?: string;
  details?: string;
}): AppError {
  const code = error.code ?? '';
  const detail = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();

  if (code === '23505') {
    if (detail.includes('youtube_id')) {
      return new ConflictError('A Reel with this YouTube video already exists in the Archive');
    }
    if (detail.includes('catalog_number')) {
      return new ConflictError('This Catalog Number is already assigned to another Reel');
    }
    if (detail.includes('categories_number')) {
      return new ConflictError('Another Category already uses this number');
    }
    if (detail.includes('categories_pkey') || detail.includes('slug')) {
      return new ConflictError('A Category with this slug already exists');
    }
    if (detail.includes('reels_pkey')) {
      return new ConflictError('A Reel with this ID already exists');
    }
    return new ConflictError('A record with these unique details already exists');
  }

  if (code === '23503') {
    if (detail.includes('category')) {
      return new ConflictError(
        'Cannot complete this change because Reels still belong to this Category',
      );
    }
    return new ValidationError('Referenced Category does not exist');
  }

  if (code === '23514') {
    if (detail.includes('reels_published_requires_curator_note')) {
      return new ValidationError('Add a Curator Note before publishing this Reel');
    }
    if (detail.includes('duration')) {
      return new ValidationError('Duration must use m:ss or h:mm:ss format');
    }
    return new ValidationError('Submitted data failed database validation');
  }

  if (code === '22023') {
    if (detail.includes('catalog numbers are permanent')) {
      return new ValidationError('Catalog numbers are permanent and cannot be changed');
    }
    return new ValidationError('Invalid reorder or update request');
  }

  if (code === 'PGRST116') {
    return new NotFoundError('Requested record was not found');
  }

  return new AppError('Database operation failed. Please try again', {
    status: 500,
    code: 'DATABASE_ERROR',
    cause: error,
  });
}

export function getSafeErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof AppError) {
    return error.message;
  }
  return fallback;
}
