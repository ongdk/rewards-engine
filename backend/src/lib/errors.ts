export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidCredentialsError extends AppError {
  constructor() {
    super(401, "Invalid credentials", "INVALID_CREDENTIALS");
  }
}

export class UsernameTakenError extends AppError {
  constructor() {
    super(409, "Username already taken", "USERNAME_TAKEN");
  }
}

export class AuthenticationRequiredError extends AppError {
  constructor() {
    super(401, "Authentication required", "AUTHENTICATION_REQUIRED");
  }
}
