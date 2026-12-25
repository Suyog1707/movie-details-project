import { expect, test } from "vitest";
import loader from "@/lib/image-loader";

test("picks the smallest TMDB size that covers the width", () => {
  expect(loader({ src: "/a.jpg", width: 320 })).toBe("https://image.tmdb.org/t/p/w342/a.jpg");
  expect(loader({ src: "/a.jpg", width: 3000 })).toBe("https://image.tmdb.org/t/p/original/a.jpg");
});

test("leaves absolute addresses alone", () => {
  expect(loader({ src: "https://x.test/a.png", width: 320 })).toBe("https://x.test/a.png");
});
