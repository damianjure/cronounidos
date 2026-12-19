import { expect, it } from "vitest";
import {
  askedByLine,
  openPostHref,
  openPostRows,
} from "../src/lib/home-open-posts";

const post = {
  meetingId: "10000000-0000-4000-8000-000000000710",
  title: "Domingo 2",
  date: "2027-03-07",
  teamId: "20000000-0000-4000-8000-000000000900",
  teamName: "Música",
  positionId: "30000000-0000-4000-8000-000000002310",
  role: "Guitarra",
  requestedBy: "Carla Coordina",
};

it("reads the rows of list_my_open_posts and refuses anything else", () => {
  expect(openPostRows.safeParse([post]).success).toBe(true);
  expect(openPostRows.safeParse([{ ...post, role: undefined }]).success).toBe(
    false,
  );
  expect(openPostRows.safeParse(null).success).toBe(false);
});

it("«Elegir quién» goes to the team's sheet of that draft, on the post, and back to Inicio", () => {
  expect(openPostHref(post)).toBe(
    `/cronograma/${post.meetingId}/personas?volver=inicio#puesto-${post.positionId}`,
  );
});

it("says who asked, and nothing when nobody is known", () => {
  expect(askedByLine(post)).toBe("Lo pidió Carla Coordina");
  expect(askedByLine({ ...post, requestedBy: null })).toBeNull();
});
