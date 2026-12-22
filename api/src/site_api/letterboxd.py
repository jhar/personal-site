"""Recently watched movies from Justin's Letterboxd RSS feed."""

import re
from html import unescape
from typing import Any

RSS_URL = "https://letterboxd.com/maybejustin/rss/"

Movie = dict[str, Any]


def _tag(chunk: str, pattern: str) -> str | None:
    match = re.search(pattern, chunk)
    return match.group(1).strip() if match else None


def parse_feed(xml: str) -> list[Movie]:
    movies: list[Movie] = []
    for chunk in xml.split("<item>")[1:]:
        title = unescape(
            _tag(chunk, r"<letterboxd:filmTitle>([^<]+)</letterboxd:filmTitle>") or ""
        )
        year = _tag(chunk, r"<letterboxd:filmYear>([^<]+)</letterboxd:filmYear>") or ""
        watched = _tag(chunk, r"<letterboxd:watchedDate>([^<]+)</letterboxd:watchedDate>") or ""
        rating = _tag(chunk, r"<letterboxd:memberRating>([^<]+)</letterboxd:memberRating>")
        review_link = _tag(chunk, r"<link>([^<]+)</link>") or ""
        # The film's own page. A rewatch's review link ends in its number (/film/heat/2/).
        link = re.sub(r"/maybejustin/film/([^/]+)/.*", r"/film/\1/", review_link)

        cdata_match = re.search(r"<description><!\[CDATA\[([\s\S]*?)\]\]></description>", chunk)
        cdata = cdata_match.group(1) if cdata_match else ""
        poster = _tag(cdata, r'src="([^"]+)"') or ""

        if not title or not poster:
            continue
        movie: Movie = {
            "title": title,
            "year": year,
            "watchedDate": watched,
            "posterUrl": poster,
            "link": link,
        }
        if rating:
            movie["rating"] = float(rating)
        movies.append(movie)
    return movies
