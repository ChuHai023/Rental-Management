



import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "./lib/prisma";
import { account_role } from "@/generated/prisma/client";
import { AccountType } from "./lib/types/next-auth";

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: {
    strategy: "jwt",
  },

  providers: [
    Credentials({
      credentials: {
        email: {
          label: "Email",
          type: "email",
        },
        password: {
          label: "Mật khẩu",
          type: "password",
        },
        accountType: {
          label: "Loại tài khoản",
          type: "text",
        },
      },

      async authorize(credentials) {
        if (
          !credentials?.email ||
          !credentials?.password ||
          !credentials?.accountType
        ) {
          return null;
        }

        const email = String(credentials.email).trim();
        const password = String(credentials.password);
        const accountType = String(credentials.accountType);

        // Đăng nhập quản trị viên
        if (accountType === "ADMIN") {
          const admin = await prisma.admins.findUnique({
            where: { email },
          });

          if (!admin || admin.status !== "ACTIVE" || !admin.password_hash) {
            return null;
          }

          const isPasswordValid = await bcrypt.compare(
            password,
            admin.password_hash,
          );

          if (!isPasswordValid) {
            return null;
          }

          await prisma.admins.update({
            where: { id: admin.id },
            data: { last_login_at: new Date() },
          });

          return {
            id: admin.id.toString(),
            email: admin.email,
            role: admin.role,
            accountType: "ADMIN",
          };
        }

        // Đăng nhập người thuê
        if (accountType === "TENANT") {
          const user = await prisma.users.findUnique({
            where: { email },
          });

          if (!user || user.status !== "ACTIVE" || !user.password_hash) {
            return null;
          }

          const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash,
          );

          if (!isPasswordValid) {
            return null;
          }

          await prisma.users.update({
            where: { id: user.id },
            data: { last_login_at: new Date() },
          });

          return {
            id: user.id.toString(),
            email: user.email,
            role: user.role,
            accountType: "TENANT",
          };
        }

        return null;
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.accountType = user.accountType;
      }

      return token;
    },

    async session({ session, token }) {
    if (session.user) {
      session.user.id = String(token.id);
      session.user.role = token.role as account_role;
      session.user.accountType = token.accountType as AccountType;
    }

    return session;
  },
  },
});
