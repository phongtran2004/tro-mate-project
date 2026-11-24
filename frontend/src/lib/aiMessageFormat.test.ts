import { describe, expect, it } from "vitest";
import { parseAiInline, parseAiMessage } from "./aiMessageFormat";

describe("parseAiMessage", () => {
  it("turns asterisk bullets into bullet lines without the leading asterisk", () => {
    // the exact shape of a real assistant answer that used to show raw "*" characters
    const lines = parseAiMessage(
      "* **Studio mới xây gần ĐH Công Nghiệp (ID: 08e600e1)**\n* **Giá:** 3.500.000 đ/tháng.",
    );

    expect(lines).toEqual([
      { kind: "bullet", tokens: [{ type: "bold", text: "Studio mới xây gần ĐH Công Nghiệp (ID: 08e600e1)" }] },
      {
        kind: "bullet",
        tokens: [
          { type: "bold", text: "Giá:" },
          { type: "text", text: " 3.500.000 đ/tháng." },
        ],
      },
    ]);
  });

  it("recognises dash bullets, numbered items, headings and blank lines", () => {
    const lines = parseAiMessage("## Gợi ý\n\n- Phòng A\n1. Bước một\n2) Bước hai\nCâu thường");

    expect(lines.map((line) => line.kind)).toEqual([
      "heading",
      "blank",
      "bullet",
      "numbered",
      "numbered",
      "text",
    ]);
    expect(lines[3]).toMatchObject({ marker: "1." });
  });

  it("does not treat a price range or a mid-sentence asterisk as a bullet", () => {
    expect(parseAiMessage("3-4 triệu/tháng")[0].kind).toBe("text");
    expect(parseAiMessage("-5% phí dịch vụ")[0].kind).toBe("text");
  });
});

describe("parseAiInline", () => {
  it("never leaves markdown asterisks in the visible text", () => {
    const samples = [
      "Phòng **đẹp** và *thoáng*",
      "**Ưu điểm:** có bếp riêng",
      "Chữ đậm **chưa đóng",
      "Bình thường",
    ];
    for (const sample of samples) {
      const visible = parseAiInline(sample)
        .map((token) => token.text)
        .join("");
      expect(visible).not.toContain("*");
    }
  });

  it("keeps internal and http links, and downgrades unsafe links to plain text", () => {
    expect(parseAiInline("[Xem phòng](/phong-tro/abc)")).toEqual([
      { type: "link", text: "Xem phòng", href: "/phong-tro/abc" },
    ]);
    expect(parseAiInline("[x](javascript:alert(1))")[0]).toMatchObject({ type: "text" });
    expect(
      parseAiInline("[x](javascript:alert(1))").some((token) => token.type === "link"),
    ).toBe(false);
  });
});
