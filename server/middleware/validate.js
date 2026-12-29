/** validate(schema)            -> validates req.body
 *  validate(schema, "query")   -> validates req.query */
function validate(schema, source = "body") {
  return (req, _res, next) => {
    const parsed = schema.parse(req[source] ?? {});
    // Express 5 makes req.query read-only, so keep parsed query data on req.validatedQuery
    if (source === "query") req.validatedQuery = parsed;
    else req[source] = parsed;
    next();
  };
}

module.exports = validate;
