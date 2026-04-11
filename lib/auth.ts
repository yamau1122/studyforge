import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const secret = process.env["AUTH_SECRET"];
  console.log("[auth.ts] AUTH_SECRET present:", !!secret, "length:", secret?.length ?? 0);
  return {
    secret,
    trustHost: true,
    adapter: PrismaAdapter(prisma),
    providers: [
      Google({
        clientId: process.env["AUTH_GOOGLE_ID"],
        clientSecret: process.env["AUTH_GOOGLE_SECRET"],
      }),
    ],
    pages: {
      signIn: "/login",
    },
    callbacks: {
      session({ session, user }) {
        session.user.id = user.id;
        return session;
      },
    },
  };
});
