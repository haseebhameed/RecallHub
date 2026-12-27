export type DataErrorKind = "bad_request" | "unauthenticated" | "repository_failure";

const STATUS_BY_KIND: Record<DataErrorKind, number> = {
  bad_request: 400,
  unauthenticated: 401,
  repository_failure: 500,
};

export class DataError extends Error {
  readonly kind: DataErrorKind;
  readonly status: number;

  constructor(kind: DataErrorKind, message: string) {
    super(message);
    this.name = "DataError";
    this.kind = kind;
    this.status = STATUS_BY_KIND[kind];
  }
}

export function repositoryFailure(): DataError {
  return new DataError("repository_failure", "Unable to read private hub data.");
}
