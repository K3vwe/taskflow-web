import { describe, expect, it } from "vitest";
import { validateSignupFields, type SignupData } from "@/utils/validators";

const valid: SignupData = {
  fullname: "Ada Cole",
  username: "ada",
  email: "ada+tasks@example.org",
  password: "abcd1234",
};

describe("signup validation", () => {
  it("accepts a valid registration with an eight-character password", () => {
    expect(validateSignupFields(valid)).toEqual({});
  });

  it("reports every missing field together", () => {
    const errors = validateSignupFields({
      fullname: "",
      username: "",
      email: "",
      password: "",
    });
    expect(Object.keys(errors).sort()).toEqual([
      "email",
      "fullname",
      "password",
      "username",
    ]);
  });

  for (const field of ["fullname", "username"] as const) {
    it(`rejects a whitespace-only ${field}`, () => {
      expect(
        validateSignupFields({ ...valid, [field]: "  \t " })[field],
      ).toBeTruthy();
    });
    it(`accepts 50 Unicode code points after trimming ${field}`, () => {
      expect(
        validateSignupFields({ ...valid, [field]: " " + "𐐀".repeat(50) + " " }),
      ).toEqual({});
    });
    it(`rejects a 51-character ${field}`, () => {
      expect(
        validateSignupFields({ ...valid, [field]: "a".repeat(51) })[field],
      ).toBeTruthy();
    });
  }

  it.each([
    "ada",
    "@example.org",
    "a@@example.org",
    "ada@example",
    "a b@example.org",
  ])("rejects %s", (email) => {
    expect(validateSignupFields({ ...valid, email }).email).toBeTruthy();
  });

  it("accepts surrounding email whitespace", () => {
    expect(
      validateSignupFields({ ...valid, email: " ada@example.org " }),
    ).toEqual({});
  });

  it("rejects seven code points even when they occupy eight UTF-16 units", () => {
    expect(
      validateSignupFields({ ...valid, password: "123456🔑" }).password,
    ).toBeTruthy();
  });

  it("preserves password whitespace", () => {
    expect(validateSignupFields({ ...valid, password: "1234567 " })).toEqual(
      {},
    );
  });
});
