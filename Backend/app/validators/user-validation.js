import { ROLES } from "../models/user-model.js";

const email = {
  exists: { errorMessage: "email field is required", bail: true },
  isString: { errorMessage: "email should be in valid format", bail: true },
  trim: true,
  notEmpty: { errorMessage: "email can't be empty", bail: true },
  isEmail: { errorMessage: "email should be in valid format", bail: true },
  normalizeEmail: true,
};

// Passwords are not trimmed: spaces are part of the password.
// bcrypt only uses the first 72 bytes, so longer passwords are refused.
const strongPassword = (label) => ({
  exists: { errorMessage: `${label} field is required`, bail: true },
  isString: { errorMessage: `${label} must be text`, bail: true },
  notEmpty: { errorMessage: `${label} cannot be empty`, bail: true },
  isLength: { options: { max: 64 }, errorMessage: `${label} can be at most 64 characters`, bail: true },
  isStrongPassword: {
    options: { minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 },
    errorMessage: "password must contain one number, lowercase, uppercase, symbol, and the minimum length should be 8"
  },
});

export const userRegisterSchema = {
  email,
  password: strongPassword("password"),
};

// Login only checks that something was typed; whether it is right is checked against the hash
export const userLoginSchema = {
  email,
  password: {
    exists: { errorMessage: "password field is required", bail: true },
    isString: { errorMessage: "password must be text", bail: true },
    notEmpty: { errorMessage: "password cannot be empty", bail: true },
    isLength: { options: { max: 200 }, errorMessage: "password is too long" },
  },
};

const emailedToken = {
  in: ["body"],
  exists: { errorMessage: "token is required", bail: true },
  isString: { errorMessage: "token must be text", bail: true },
  isLength: { options: { min: 20, max: 100 }, errorMessage: "This link is not complete. Open it from the email again." },
};

export const userVerifySchema = {
  token: emailedToken,
  password: userLoginSchema.password,
};

export const userForgotSchema = { email };

export const userNewPassSchema = {
  token: emailedToken,
  newPassword: strongPassword("newPassword"),
};

export const userResetPassSchema = {
  password: {
    exists: { errorMessage: "password field is required", bail: true },
    isString: { errorMessage: "password must be text", bail: true },
    notEmpty: { errorMessage: "password cannot be empty" },
  },
  newPassword: strongPassword("newPassword"),
};

export const userRoleSchema = {
  role: {
    in: ["body"],
    exists: { errorMessage: "role is required", bail: true },
    isIn: { options: [ROLES], errorMessage: `role must be one of: ${ROLES.join(", ")}` },
  },
};
