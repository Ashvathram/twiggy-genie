import { describe, expect, test } from "vitest";
import { addToCart, updateCartItem, viewCart } from "@/lib/cart";
import { findProblem } from "@/lib/rules";
import { expectRefusal, newUser } from "./helpers";

// From the dataset, all at R001 in Bengaluru:
// D0001 Mysore Masala Dosa, veg, not Jain, no allergens, ₹343
// D0002 Chettinad Chicken, non-veg, ₹286
// D0003 Rava Upma, veg, Jain, gluten and tree nut, ₹343

describe("diet and allergy rules", () => {
  const dish = (veg_type: "veg" | "egg" | "nonveg", jain_friendly = false) => ({
    name: "Dish",
    veg_type,
    jain_friendly,
    allergens: ["peanut", "soy"],
  });
  const fits = (
    diet: "veg" | "jain" | "eggetarian" | "nonveg",
    d: ReturnType<typeof dish>,
  ) => findProblem(d, { diet, allergens: [] }) === null;

  test("each diet allows exactly the right dishes", () => {
    expect([
      fits("veg", dish("veg")),
      fits("veg", dish("egg")),
      fits("veg", dish("nonveg")),
    ]).toEqual([true, false, false]);
    expect([
      fits("eggetarian", dish("veg")),
      fits("eggetarian", dish("egg")),
      fits("eggetarian", dish("nonveg")),
    ]).toEqual([true, true, false]);
    expect([
      fits("nonveg", dish("veg")),
      fits("nonveg", dish("egg")),
      fits("nonveg", dish("nonveg")),
    ]).toEqual([true, true, true]);
    expect([
      fits("jain", dish("veg", true)),
      fits("jain", dish("veg", false)),
      fits("jain", dish("egg", true)),
    ]).toEqual([true, false, false]);
  });

  test("one matching allergen is enough to refuse", () => {
    const problem = findProblem(dish("veg"), {
      diet: "nonveg",
      allergens: ["dairy", "soy"],
    });
    expect(problem?.code).toBe("ALLERGEN");
  });

  test("the cart refuses what the user can't eat, and stays empty", async () => {
    const allergic = await newUser({ allergens: ["tree_nut"] });
    await expectRefusal(addToCart(allergic, "D0003"), "ALLERGEN");
    const veg = await newUser({ diet: "veg" });
    await expectRefusal(addToCart(veg, "D0002"), "DIET");
    const jain = await newUser({ diet: "jain" });
    await expectRefusal(addToCart(jain, "D0001"), "DIET");
    for (const user of [allergic, veg, jain]) {
      expect((await viewCart(user)).items).toEqual([]);
    }
  });
});

describe("cart", () => {
  test("adds, changes and removes dishes", async () => {
    const user = await newUser();
    await addToCart(user, "D0001");
    expect(await addToCart(user, "D0002", 2)).toMatchObject({
      total: 343 + 2 * 286,
      budget_warning: expect.stringContaining("₹415 over"),
      budget: 500,
    });
    expect(await updateCartItem(user, "D0002", 1)).toMatchObject({
      total: 629,
    });
    const cart = await updateCartItem(user, "D0002", 0);
    expect(cart).toMatchObject({ total: 343, budget_warning: null });
    expect(cart.items.map((item) => item.dish_id)).toEqual(["D0001"]);
  });

  test("adds made at the same moment are all counted", async () => {
    const user = await newUser();
    await Promise.all([1, 2, 3, 4, 5].map(() => viewCart(user))); // opens 5 connections
    await Promise.all([1, 2, 3, 4, 5].map(() => addToCart(user, "D0001")));
    expect((await viewCart(user)).items[0].quantity).toBe(5);
  });

  test("nobody sees another user's cart", async () => {
    const [first, second] = [await newUser(), await newUser()];
    await addToCart(first, "D0001");
    expect((await viewCart(second)).items).toEqual([]);
    await expectRefusal(updateCartItem(second, "D0001", 5), "NOT_FOUND");
  });

  test("refuses closed restaurants, other cities and dishes that don't exist", async () => {
    // D0301 is at R013 in Bengaluru, which is closed.
    const closed = await newUser({ city: "Bengaluru" });
    await expectRefusal(addToCart(closed, "D0301"), "RESTAURANT_CLOSED");
    await expectRefusal(
      addToCart(await newUser({ city: "Pune" }), "D0001"),
      "OUTSIDE_CITY",
    );
    await expectRefusal(addToCart(await newUser(), "D9999"), "NOT_FOUND");
  });

  test("holds one restaurant at a time", async () => {
    const user = await newUser();
    await addToCart(user, "D0001");
    // D0151 is at R007, also in Bengaluru.
    await expectRefusal(addToCart(user, "D0151"), "OTHER_RESTAURANT");
    const cart = await addToCart(user, "D0151", 1, true);
    expect(cart.items.map((item) => item.dish_id)).toEqual(["D0151"]);
  });

  test.each([0, -1, 1.5, 51])("refuses a quantity of %s", async (quantity) => {
    await expectRefusal(
      addToCart(await newUser(), "D0001", quantity),
      "QUANTITY",
    );
  });
});
