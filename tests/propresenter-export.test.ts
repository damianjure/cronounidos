import { describe, expect, it } from "vitest";
import {
  formatForProPresenter,
  proPresenterFileName,
} from "@/lib/music/propresenter";

describe("exportar para ProPresenter", () => {
  it("keeps one blank line between slides, LF endings and a final newline", () => {
    expect(formatForProPresenter("uno  \r\ndos\r\n\r\n\r\n\r\ntres\r\n")).toBe(
      "uno\ndos\n\ntres\n",
    );
  });

  it("leaves lyrics that are already well formed unchanged", () => {
    const ok = "//A Dios dale gloria//\nÉl te dará\n\nSegunda diapositiva\n";
    expect(formatForProPresenter(ok)).toBe(ok);
  });

  it("builds a readable file name without characters Windows or macOS reject", () => {
    expect(proPresenterFileName("¿Quién Podrá?")).toBe("¿Quién Podrá.txt");
    expect(proPresenterFileName('A/B: "Santo"')).toBe("A B Santo.txt");
    expect(proPresenterFileName("   ")).toBe("Canción.txt");
  });
});
