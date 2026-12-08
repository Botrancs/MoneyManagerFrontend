export interface User {
  id?: number | string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user?: User;
  message?: string;
}
