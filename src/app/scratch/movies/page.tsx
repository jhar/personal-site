import Page from "@/components/Page";
import { pageMetadata } from "@/lib/metadata";
import RecentMovies from "./RecentMovies";

export const metadata = pageMetadata({ title: "Recently Watched Movies", description: "Movies Justin Harrison has watched lately, from Letterboxd.", path: "/scratch/movies" });

export default function Movies() {
  return (
    <Page>
      <h1 className="mb-4 text-lg">Recently Watched Movies</h1>
      <RecentMovies />
    </Page>
  );
}
