import { checkSchema, validationResult } from "express-validator";

// Checks the request against a schema and answers 400 with every problem found
const validate = (schema) => [
  checkSchema(schema),
  (req, res, next) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) return next();
    res.status(400).json({ errors: errors.array() });
  },
];

export default validate;
