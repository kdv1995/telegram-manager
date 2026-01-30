export type AuthUser = {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};
