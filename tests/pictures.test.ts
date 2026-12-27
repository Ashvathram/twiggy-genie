import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { pictureOf } from "@/components/dish-picture";
import dishes from "@/data/dishes.json";

test("every dish has a picture", () => {
  const missing = dishes.filter(
    (dish) => !existsSync(`public${pictureOf(dish.name)}`),
  );
  expect(missing.map((dish) => dish.name)).toEqual([]);
});
