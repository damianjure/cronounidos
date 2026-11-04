import { expect, it } from "vitest";
import { resourcePath } from "@/lib/editor/upload-validation";

const uuid = "11111111-1111-4111-8111-111111111111";

it.each(["png", "jpg", "webp", "pdf"])(
  "accepts an org/uuid path with a .%s extension",
  (ext) => {
    expect(resourcePath.safeParse(`${uuid}/${uuid}.${ext}`).success).toBe(true);
  },
);
it.each([
  "",
  `${uuid}/../${uuid}.png`,
  `../${uuid}.png`,
  `${uuid}/${uuid}.exe`,
  `${uuid}/${uuid}.png/extra`,
  `/${uuid}.png`,
  `${uuid}/${uuid}.png\n`,
  `${"a".repeat(300)}/${uuid}.png`,
])("rejects %j", (value) => {
  expect(resourcePath.safeParse(value).success).toBe(false);
});
