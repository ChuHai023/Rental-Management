
import type { DefaultSession, DefaultUser } from "next-auth";

type AccountRole = "LANDLORD" | "TENANT";
type AccountType = "ADMIN" | "TENANT";

declare module "next-auth" {
  interface User extends DefaultUser {
    id: string;
    role: AccountRole;
    accountType: AccountType;
  }

  interface Session {
    user: {
      id: string;
      role: AccountRole;
      accountType: AccountType;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: AccountRole;
    accountType: AccountType;
  }
}
