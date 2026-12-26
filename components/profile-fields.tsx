"use client";

import { useState } from "react";
import { CITIES, CITY_CENTRE, PLACES } from "@/lib/places";
import { ALLERGENS, DIETS, type Diet, type Profile } from "@/lib/profile";
import { DietMark } from "./diet-mark";
import { Field, FieldError } from "./form";

const DIET_NAMES: Record<Diet, string> = {
  veg: "Veg",
  jain: "Jain",
  eggetarian: "Veg and egg",
  nonveg: "Non-veg",
};

// Turns mango when it is picked.
const CHOICE =
  "flex cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-rule px-4 py-2 font-medium has-checked:border-mango has-checked:bg-mango/25";

// The boxes shared by the sign up form and the profile page.
export function ProfileFields({
  profile,
  errors = {},
}: {
  profile?: Profile;
  errors?: Record<string, string[] | undefined>;
}) {
  const [city, setCity] = useState(profile?.city ?? "");

  return (
    <>
      <fieldset>
        <legend className="font-display text-lg font-bold">What you eat</legend>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {DIETS.map((diet) => (
            <label key={diet} className={CHOICE}>
              <input
                type="radio"
                name="diet"
                value={diet}
                defaultChecked={profile?.diet === diet}
                className="size-4 accent-leaf"
              />
              <DietMark diet={diet} />
              {DIET_NAMES[diet]}
            </label>
          ))}
        </div>
        <FieldError errors={errors.diet} />
      </fieldset>

      <fieldset>
        <legend className="font-display text-lg font-bold">Allergies</legend>
        <p className="text-sm text-muted">
          Tick any you have. Genie won&apos;t add a dish that lists them.
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {ALLERGENS.map((allergen) => (
            <label key={allergen} className={CHOICE}>
              <input
                type="checkbox"
                name="allergens"
                value={allergen}
                defaultChecked={profile?.allergens.includes(allergen)}
                className="size-4 accent-chilli"
              />
              <span className="first-letter:uppercase">
                {allergen.replace("_", " ")}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-3 font-display text-lg font-bold">
          Where it goes
        </legend>
        <Field label="City" name="city" errors={errors.city}>
          <select
            id="city"
            name="city"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            className="box"
          >
            <option value="" disabled>
              Choose a city
            </option>
            {CITIES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Field>
        <Field label="Area nearest you" name="area" errors={errors.area}>
          {/* The key makes the box start again when the city changes. */}
          <select
            key={city}
            id="area"
            name="area"
            defaultValue={city === profile?.city ? profile.area : CITY_CENTRE}
            className="box"
          >
            {Object.keys(PLACES[city] ?? { [CITY_CENTRE]: 0 }).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field
            label="House and street"
            name="address"
            errors={errors.address}
          >
            <input
              id="address"
              name="address"
              defaultValue={profile?.address}
              autoComplete="street-address"
              className="box"
            />
          </Field>
        </div>
        <Field
          label="Usual budget for an order, in ₹"
          name="budget"
          errors={errors.budget}
        >
          <input
            id="budget"
            name="budget"
            type="number"
            inputMode="numeric"
            defaultValue={profile?.budget ?? 500}
            className="box tabular-nums"
          />
        </Field>
      </fieldset>
    </>
  );
}
