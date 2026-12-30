## Types

In code with static types, for the types this work adds or changes, never in an outward shape (an API, a schema, a configuration key):

- A state the requirements or facts you were given rule out is one the type cannot hold: a union of variants instead of flags or optional fields that must agree, a type of its own for a checked value. Only by means the codebase or its language already has: no new dependency.
- Data from outside is checked once, where it enters, and passed on as that type: no second check further in.
