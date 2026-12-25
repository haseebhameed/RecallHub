import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RecallHub",
    short_name: "RecallHub",
    description: "Private personal knowledge and developer workspace hub.",
    start_url: "/",
    display: "standalone",
    background_color: "#09110f",
    theme_color: "#09110f",
  };
}
