export interface User {
  id: number;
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

export interface UpdateProfileRequest {
  name: string;
  email: string;
}