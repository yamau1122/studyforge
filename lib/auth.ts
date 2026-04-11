import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";

// Use lazy initialization so NextAuth reads AUTH_SECRET from process.env at
// request time (not module load time). Do NOT inline env vars here — let
// setEnvDefaults pick them up internally at runtime.
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  trustHost: true,
  adapter: PrismaAdapter(prisma),
  providers: [
    // NextAuth v5 auto-reads AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET by convention
    Google(),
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
}));
