import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

function getDashboardPathForRole(role?: string | null) {
  if (role === "employee") {
    return "/employee-dashboard";
  }

  if (role === "superadmin") {
    return "/superadmin-dashboard";
  }

  return "/manager-dashboard";
}

export default withAuth(
  function proxy(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;
    const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/register");

    if (token && isAuthPage) {
      return NextResponse.redirect(new URL(getDashboardPathForRole(token.role), req.url));
    }

    if (token?.role === "superadmin" && pathname.startsWith("/manager-dashboard")) {
      return NextResponse.redirect(new URL("/superadmin-dashboard", req.url));
    }

    if (token?.role === "employee" && pathname.startsWith("/manager-dashboard")) {
      return NextResponse.redirect(new URL("/employee-dashboard", req.url));
    }

    if (token?.role !== "superadmin" && pathname.startsWith("/superadmin-dashboard")) {
      return NextResponse.redirect(new URL(getDashboardPathForRole(token?.role), req.url));
    }

    if (token && token.role !== "employee" && pathname.startsWith("/employee-dashboard")) {
      return NextResponse.redirect(new URL(getDashboardPathForRole(token.role), req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        if (
          req.nextUrl.pathname === "/" ||
          req.nextUrl.pathname.startsWith("/login") ||
          req.nextUrl.pathname.startsWith("/register")
        ) {
          return true;
        }

        return Boolean(token);
      },
    },
  },
);

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};