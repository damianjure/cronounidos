/** A table that cannot be read, for doubles that only care about the RPCs. */
export const unreadableTable = () => {
  const answer = Promise.resolve({
    data: null,
    error: { message: "not under test" },
  });
  const query: Record<string, unknown> = { then: answer.then.bind(answer) };
  for (const step of ["select", "eq", "neq", "order", "maybeSingle"])
    query[step] = () => query;
  return query;
};
