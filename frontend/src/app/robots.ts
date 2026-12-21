import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config";

// robots.txt (FR-13): public pages are crawlable; account areas are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/account",
        "/dashboard",
        "/admin",
        "/shortlist",
        "/login",
        "/register",
        "/publisher/",
        "/verify-email",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
