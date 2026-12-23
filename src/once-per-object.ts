// Gives a function that calls `make` 1 time for each object and then gives the same result again.
export function oncePerObject<Key extends object, Result extends object>(
  make: (key: Key) => Result,
): (key: Key) => Result {
  const results = new WeakMap<Key, Result>();
  return (key) => {
    const result = results.get(key) ?? make(key);
    results.set(key, result);
    return result;
  };
}
