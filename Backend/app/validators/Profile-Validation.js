const proflieSchema = {
  userName: {
    exists: { errorMessage: "userName field is required", bail: true },
    isString: { errorMessage: "userName must be a string", bail: true },
    trim: true,
    notEmpty: { errorMessage: "userName can't be empty", bail: true },
    isLength: {
      options: { min: 3, max: 30 },
      errorMessage: "userName must be between 3 and 30 characters"
    },
  },
  bio: {
    optional: true,
    isString: { errorMessage: "bio must be a string", bail: true },
    trim: true,
    isLength: {
      options: { max: 500 },
      errorMessage: "bio cannot be longer than 500 characters"
    }
  },
};

export default proflieSchema;
