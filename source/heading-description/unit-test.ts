import { expect, test } from "vitest";
import { checkHeadingDescriptions } from "@sharadox/interface-web-library/heading-description-check";

test("every titled card and section of the calendar's screens says what it is (the owner's rule for applications)", () => {
  expect(checkHeadingDescriptions("source", { components: ["Card", "Section"] })).toEqual([]);
});
