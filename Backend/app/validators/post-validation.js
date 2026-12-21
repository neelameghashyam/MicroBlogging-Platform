// The author always comes from the login token, so "user" is not accepted here.
const requiredText = (label, max) => ({
  in: ["body"],
  exists: { errorMessage: `${label} field is required`, bail: true },
  isString: { errorMessage: `${label} must be a string`, bail: true },
  trim: true,
  notEmpty: { errorMessage: `${label} cannot be empty` },
  isLength: {
    options: { max },
    errorMessage: `${label} cannot be longer than ${max} characters`
  }
});

export const postSchemaValidation = {
  title: requiredText("Title", 255),
  body: requiredText("Body", 5000),
  keywords: {
    in: ["body"],
    optional: true,
    isString: { errorMessage: "Keywords must be a string" },
    isLength: {
      options: { max: 255 },
      errorMessage: "Keywords cannot be longer than 255 characters"
    }
  }
};

export const commentSchemaValidation = {
  body: requiredText("Comment", 5000)
};
