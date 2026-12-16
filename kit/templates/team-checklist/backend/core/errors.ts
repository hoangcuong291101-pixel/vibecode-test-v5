// Intentional error: a service throws it, be/index.ts turns it into { error: "<Vietnamese sentence>" }.
// Example: throw new BusinessError(404, 'Không tìm thấy việc này.');
export class BusinessError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 413 | 429,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
